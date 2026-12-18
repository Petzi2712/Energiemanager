"""Lokale Pilotabnahme nach test_api. Ausschließlich synthetische Daten."""
import datetime as dt
import json
import re
import unittest
import uuid
from test_api import MAIL, NEW_PASSWORD
from test_v08 import Client


def key():
    return str(uuid.uuid4())


class Handover(unittest.TestCase):
    def request(self, path, body=None, method=None, status=201):
        code, result = self.admin.req('/api/' + path, method or 'POST', body)
        self.assertEqual(code, status, result)
        return result

    def test_pilot(self):
        self.admin = Client()
        self.assertEqual(self.admin.login('admin@sysdatiq.local', NEW_PASSWORD)[0], 200)
        cid = self.request('customers/', dict(name='Pilot GmbH', number=key()))['id']
        path = 'intakes/' + cid + '/'
        def node(kind, name, parent=None, **extra):
            return self.request('technical/'+cid+'/nodes', dict(
                name=name, kind=kind, number=key(), parentId=parent, **extra))['node']['id']

        sites = [node('Site', name) for name in ['Nord', 'Süd']]
        buildings = [node('Building', 'Halle '+str(j), s) for j, s in enumerate(sites)]
        for j in range(10):
            node('ConsumerAsset', 'LED '+str(j), buildings[j%2], quantity=24,
                 ratedPowerW=150, annualHours=2000, loadFactor=1, notes='Datenblatt')
        meters = [self.request('meters/?customerId='+cid, dict(number=key(), name='Zähler '+str(j),
                  nodeId=buildings[j%2], at='2025-01-01T10:00:00Z', initialValue=0,
                  device=dict(number=key(), factor=2)))['id'] for j in range(5)]
        users = []
        for j, role in enumerate(['CustomerUser','CustomerUser','Reader']):
            user = self.request('users/', dict(role=role, customerIds=[cid], name='Test '+str(j),
                                email=key()+'@example.test'))
            users.append(user)
            self.request('users/'+user['id']+'/site-access',
                         dict(customerId=cid, restricted=True, siteIds=[sites[j%2]]), 'PUT', 200)
        today = dt.date.today()
        answers = dict(goal='Transparenz', owner='Test', reader='Test', date=str(today),
                       next=str(today+dt.timedelta(days=30)), handover='Beide Hallen',
                       tasks=json.dumps([dict(id=key(),text='Interne Klärung',owner='Test',done=False)]))
        draft = dict(step=7, version=0, operation=key(), answers=answers)
        self.request(path, draft, 'PUT', 200)

        def release(version):
            review = self.admin.req('/api/'+path+'check')[1]
            return self.request(path, dict(draft, operation=key(), version=version,
                                check=review['check'],action='release'), 'PUT', 200)

        report = release(1)['reportId']
        archive = '/api/reports/'+cid+'/generated/'
        frozen = self.admin.req(archive+report+'/snapshot')[1]
        self.assertNotIn('Interne Klärung', str(frozen))
        for j, user in enumerate(users):
            invite = path+'invite/'+user['id']
            self.request(invite, status=200)
            self.request(invite, status=200)
            messages = json.load(self.admin.open.open(MAIL+'/api/v1/messages'))['messages']
            selected = [m for m in messages if m['To'][0]['Address']==user['email']]
            self.assertEqual(len(selected),1)
            mail = json.load(self.admin.open.open(MAIL+'/api/v1/message/'+selected[0]['ID']))
            token = re.search(r'#reset=([A-F0-9]{64})',mail['Text']).group(1)
            client = Client()
            self.assertEqual(client.req('/api/auth/reset','POST',dict(email=user['email'],
                             token=token,newPassword=NEW_PASSWORD))[0],200)
            self.assertEqual(client.login(user['email'],NEW_PASSWORD)[0],200)
            self.assertEqual(client.req('/api/meters/'+meters[1-j%2])[0],404)
            self.assertEqual(client.req(archive+report+'/pdf')[0],404)
            self.assertEqual(client.req('/api/'+path+'check')[0],403)
            data = client.req('/api/dashboard?customerId='+cid)[1]
            self.assertEqual(data['sites'],1)
            self.assertEqual(len(data['next']),3-j%2)
            self.assertTrue(all(x['due']==answers['next'] for x in data['next']))
            code, result = client.req('/api/meters/'+meters[j%2]+'/readings','POST',
                                      dict(at='2025-01-02T10:00:00Z',value=5))
            self.assertEqual(code,403 if j==2 else 201,result)
        self.assertEqual(self.admin.req('/api/'+path)[1]['status'],'Zur Prüfung')
        self.assertNotEqual(release(2)['reportId'],report)
        self.assertEqual(self.admin.req(archive+report+'/snapshot')[1],frozen)

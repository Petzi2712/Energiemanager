"""Aufnahme, Zugriff, Wiederholung, Belegrevision und Freigabe auf frischer bzw. migrierter DB."""
import unittest
import uuid
from test_api import NEW_PASSWORD
from test_v08 import Client


def key():
    return str(uuid.uuid4())


class IntakeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.admin = Client()
        assert cls.admin.login('admin@sysdatiq.local', NEW_PASSWORD)[0] == 200

    def setUp(self):
        self.body = dict(number=key(), name='Aufnahme GmbH', creationKey=key())
        code, self.customer = self.admin.req('/api/customers/', 'POST', self.body)
        self.assertEqual(code, 201)
        self.cid = self.customer['id']
        self.path = '/api/intakes/' + self.cid + '/'
        self.draft = dict(version=0, step=3, operation=key(),
                          answers=dict(pv='Keine vorhanden', initial='0', duration='', owner='A'))

    def test_conflict_retry_and_validation(self):
        self.assertEqual(self.customer['access'], 'Nur Aufnahme')
        self.assertEqual(self.admin.req('/api/customers/', 'POST', self.body)[1]['id'], self.cid)
        self.assertEqual(self.admin.req(self.path, 'PUT', self.draft, csrf=False)[0], 400)
        self.assertEqual(self.admin.req(self.path, 'PUT', dict(self.draft, answers={'password':'test'}))[0], 400)
        first = self.admin.req(self.path, 'PUT', self.draft)
        self.assertEqual(first[0], 200, first)
        self.assertEqual(first, self.admin.req(self.path, 'PUT', self.draft))
        self.assertEqual(self.admin.req(self.path, 'PUT', dict(self.draft, operation=key()))[0], 409)
        self.assertEqual(self.admin.req(self.path)[1]['answers'], self.draft['answers'])
        review = self.admin.req(self.path+'check')[1]
        self.assertTrue(any(x['blocking'] for x in review['issues']))
        release = dict(self.draft, step=7, version=1, operation=key(), action='release', check=review['check'])
        self.assertEqual(self.admin.req(self.path, 'PUT', release)[0], 400)
        self.assertEqual(self.admin.req(self.path)[1]['version'], 1)

    def test_existing_user_cannot_access_new_customer(self):
        users = self.admin.req('/api/users/')[1]
        u = next(x for x in users if x['email']=='ablesung@nordwerk.example')
        before = list(u['customerIds'])
        u['customerIds'].append(self.cid)
        url = '/api/users/'+u['id']
        self.assertEqual(self.admin.req(url,'PUT',u)[0],200)
        try:
            client=Client()
            self.assertEqual(client.login(u['email'],NEW_PASSWORD)[0],200)
            for path in ['/api/customers/'+self.cid, '/api/technical/'+self.cid+'/tree',
                         '/api/dashboard?customerId='+self.cid, self.path, self.path+'invoices']:
                self.assertIn(client.req(path)[0],(403,404),path)
        finally:
            u = next(x for x in self.admin.req('/api/users/')[1] if x['id']==u['id'])
            self.assertEqual(self.admin.req(url,'PUT',dict(u,customerIds=before))[0],200)

    def test_objects_and_invoices(self):
        path = '/api/technical/'+self.cid+'/nodes'
        site = dict(number='S', name='Werk', kind='Site', intakeKey=key())
        node = self.admin.req(path,'POST',site)[1]['node']
        self.assertEqual(self.admin.req(path,'POST',site)[1]['node']['id'],node['id'])
        meter = dict(number='M',name='Bezug',nodeId=node['id'],at='2025-01-01T10:00:00Z',
                     device=dict(number='D',factor=2), initialValue=0,intakeKey=key())
        url = '/api/meters/?customerId='+self.cid
        first = self.admin.req(url,'POST',meter)
        self.assertEqual(first[0],201,first)
        self.assertEqual(first[1]['id'],self.admin.req(url,'POST',meter)[1]['id'])
        bill = {'id':key(),'siteId':node['id'],'from':'2025-01-01','to':'2025-12-31',
                'amount':0,'unit':'kWh','medium':'Electricity','supplier':'Werk','reference':'A','revision':1}
        url=self.path+'invoices'
        for change in [dict(siteId=key()),dict(documentId=key()),dict(unit='m³'),dict(amount=-1)]:
            self.assertEqual(self.admin.req(url,'POST',dict(bill,**change))[0],400)
        for data in [bill,bill,dict(bill,amount=10,revision=2)]:
            self.assertEqual(self.admin.req(url,'POST',data)[0],200)
        self.assertEqual([x['amount'] for x in self.admin.req(url)[1]],[10,0])
        self.assertEqual(self.admin.req('/api/technical/'+self.cid+'/tree')[1]['points'][0]['latestReading']['value'],0)

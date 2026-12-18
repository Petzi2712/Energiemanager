"""Abnahmehelfer für neue Mandanten. Keine Umgehung der API-Freigabe."""
import datetime
import json
import re
import uuid
from test_api import MAIL, NEW_PASSWORD

def activate(test, admin, customer, user, client, restricted):
    path = '/api/intakes/' + customer
    invite = path + '/invite/' + user['id']
    test.assertEqual(admin.req(invite, 'POST')[0], 400)
    if restricted is None:
        test.assertEqual(admin.req('/api/users/' + user['id'] + '/site-access', 'PUT',
            dict(customerId=customer, restricted=False, siteIds=[]))[0], 200)
    today = datetime.date.today()
    answers = dict(goal='Transparenz', owner='Test', reader='Test', date=str(today),
                   next=str(today + datetime.timedelta(days=30)), handover='Standort geprüft')
    data = dict(version=0, step=7, answers=answers, operation=str(uuid.uuid4()))
    code, result = admin.req(path+'/', 'PUT', data)
    test.assertEqual(code, 200, result)
    code, review = admin.req(path+'/check')
    test.assertEqual(code, 200, review)
    test.assertFalse([x for x in review['issues'] if x['blocking']], review)
    data.update(version=result['version'], operation=str(uuid.uuid4()), action='release', check=review['check'])
    code, result = admin.req(path+'/', 'PUT', data)
    test.assertEqual(code, 200, result)
    test.assertEqual(admin.req(path+'/', 'PUT', data)[1]['reportId'], result['reportId'])
    test.assertEqual(admin.req(invite, 'POST')[0], 200)
    listing = json.load(admin.open.open(MAIL + '/api/v1/messages'))
    message = next(m for m in listing['messages'] if any(x['Address'] == user['email'] for x in m['To']))
    content = json.load(admin.open.open(MAIL + '/api/v1/message/' + message['ID']))
    token = re.search(r'reset=([A-F0-9]{64})', content['Text']).group(1)
    reset = dict(email=user['email'], token=token, newPassword=NEW_PASSWORD)
    test.assertEqual(client.req('/api/auth/reset', 'POST', reset)[0], 200)
    test.assertEqual(client.req('/api/auth/reset', 'POST', reset)[0], 400)
    test.assertEqual(client.login(user['email'], NEW_PASSWORD)[0], 200)
    test.assertEqual(client.req(path+'/')[0], 403)

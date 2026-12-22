"""Destructive paths are exercised with an in-memory Compose double only."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts import update as host


class HostTest(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.old=host.slot_for("sysdatiq","1.1.0",False)
        self.new=host.slot_for("sdq-test","1.2.0",True)
        self.state=dict(active=self.old,previous=None)
        self.events=[]
        def record(what):
            return lambda slot:self.events.append((what,slot["name"]))
        for name,value in {
            "STATE":Path(tmp.name)/"state.json", "start":record("start"),
            "stop":record("stop"), "healthy":record("check"), "containers":lambda slot:{},
            "copy_volumes":lambda src,dst:self.events.append(("copy",dst["name"])),
        }.items():
            change=patch.object(host,name,value)
            change.start()
            self.addCleanup(change.stop)

    def test_switchover_and_rollback(self):
        host.switch(self.state,self.new,True)
        self.assertEqual(self.state,dict(active=self.new,previous=self.old))
        host.switch(self.state,self.old,False)
        self.assertEqual(self.state,dict(active=self.old,previous=None))
        self.assertEqual(json.loads(host.STATE.read_bytes()),self.state)
        self.assertEqual(self.events,[("check","sysdatiq"),("stop","sysdatiq"),("copy","sdq-test"),
            ("start","sdq-test"),("check","sdq-test"),("stop","sdq-test"),("start","sysdatiq")])

    def test_failed_upgrade(self):
        with patch.object(host,"start",side_effect=[RuntimeError("health"), None]) as run:
            with self.assertRaises(RuntimeError):
                host.switch(self.state,self.new,True)
            self.assertEqual(run.call_args.args[0],self.old)
        self.assertNotIn("switching",self.state)
        self.assertEqual(self.state["active"],self.old)

    def test_disk_full(self):
        with patch.object(host,"copy_volumes",side_effect=OSError("disk full")):
            with self.assertRaises(OSError):
                host.switch(self.state,self.new,True)
        self.assertEqual(self.events[-1],("start","sysdatiq"))
        self.assertEqual(self.state["active"],self.old)

    def test_restart_after_interruption(self):
        self.state["switching"]=self.new
        host.recover(self.state)
        self.assertEqual(self.events,[("stop","sdq-test"),("start","sysdatiq")])

    def test_changed_commit_and_duplicate_project(self):
        with patch.object(host,"github",return_value=("1.2.0","b"*40)):
            with self.assertRaises(RuntimeError):
                host.prepare(None,("1.2.0","a"*40))
        with self.assertRaises(RuntimeError):
            host.switch(self.state,self.old,True)
        self.assertFalse(self.events)

    def test_confirmation(self):
        offer=dict(ticket="new",latest="1.10.0",previous="1.1.0",busy=False)
        valid=dict(ticket="new",version="1.10.0",action="update")
        self.assertEqual(host.authorize(valid,offer,"1.9.9"),"update")
        for change in (dict(ticket="old"), dict(version="1.10.1"),dict(action="unknown"),dict(action="rollback")):
            self.assertIsNone(host.authorize(valid|change,offer,"1.9.9"))
        self.assertIsNone(host.authorize(valid,offer,"1.10.0"))
        self.assertIsNone(host.authorize(valid,offer|dict(busy=True),"1.9.9"))

    def test_all_volumes_isolated(self):
        def fake(slot):
            status="exited" if slot==self.old else "created"
            return {svc:{"Image":"trusted","State":{"Status":status,"Running":False,"ExitCode":0},
                "Mounts":[{"Name":slot["name"]+"_"+vol,"Type":"volume","Destination":path}]}
                for svc,(vol,path) in host.VOLUMES.items()}
        with patch.object(host,"containers",fake),patch.object(host,"run") as docker:
            # Exercise the actual volume command builder independently.
            real_copy(self.old,self.new)
            self.assertEqual(docker.call_count,4)
            for call in docker.call_args_list:
                self.assertIn("readonly",str(call))
                self.assertIn("source=sysdatiq_",str(call))
                self.assertIn("source=sdq-test_",str(call))


real_copy=host.copy_volumes
if __name__=="__main__":
    unittest.main()

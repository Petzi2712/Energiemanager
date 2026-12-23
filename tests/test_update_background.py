"""Local enrollment, reconnect and protocol tests. No real autostart or Docker writes."""
from contextlib import contextmanager, ExitStack
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts import windows_setup as setup, update as host, package_windows


class BackgroundTests(unittest.TestCase):
    def setUp(self):
        stack=ExitStack()
        self.addCleanup(stack.close)
        self.root=Path(stack.enter_context(tempfile.TemporaryDirectory()))/"Demo Project"
        self.root.mkdir()
        (self.root/".env").write_text("APP_PORT=8080")
        (self.root/"compose.yaml").write_bytes((setup.PACKAGE/"compose.yaml").read_bytes())
        stack.enter_context(patch.multiple(host, ROOT=None, DATA=None, STATE=None))
        setup.select_installation(self.root)
        host.DATA.mkdir()
        self.state=dict(active=host.slot_for("sysdatiq","1.2.1",False), previous=None)
        self.command=None
        @contextmanager
        def registration():
            yield lambda: self.command, lambda value: setattr(self, "command", value)
        stack.enter_context(patch.object(setup,"registration",registration))
        self.launch=stack.enter_context(patch.object(setup.subprocess,"Popen"))

    def test_download_matches_sources_and_enrolls(self):
        self.assertEqual(package_windows.TARGET.read_bytes(),package_windows.build())
        with patch.object(setup, "PACKAGE", package_windows.TARGET):
            setup.select_installation(self.root)
            setup.install(self.state, Path("Python 3/pythonw.exe"))
        self.assertEqual((host.DATA/"background.py").read_text(),Path(host.__file__).read_text())
        self.launch.assert_called_once()

    def test_browser_activation_only_for_live_manual_windows_offer(self):
        (self.root/"scripts").mkdir()
        (self.root/"scripts/windows_setup.py").touch()
        (self.root/"pythonw.exe").touch()
        seen=[]
        def exchange(state, offer):
            seen.append(offer)
            if len(seen) == 1:
                return dict(ticket=offer["ticket"],version="1.2.1",action="background")
            if len(seen) > 2:
                raise StopIteration
        with patch.object(host,"exchange",exchange), patch.object(host,"switch") as switch, \
             patch.object(sys,"platform","win32"),patch.object(sys,"executable",str(self.root/"python.exe")), \
             patch.object(host,"github",return_value=("1.2.2","b"*40)):
            host.watch(self.state)
            switch.assert_not_called()
        self.assertTrue(seen[0]["canEnable"])
        self.assertTrue(seen[1]["busy"])
        self.assertNotEqual(seen[0]["ticket"],seen[1]["ticket"])
        self.launch.assert_called_once()
        job=dict(ticket=seen[0]["ticket"],version="1.2.1",action="background")
        for changed in [dict(canEnable=False),dict(mode="background"),dict(ticket="old"),dict(busy=True)]:
            self.assertIsNone(host.authorize(job,{**seen[0],**changed},"1.2.1"))
        self.assertIsNone(host.authorize(job,seen[0],"1.2.2"))

    def test_enable_resume_and_disable(self):
        self.state["previous"]=host.slot_for("sdq-old","1.2.0",True)
        host.save(self.state)
        setup.install(self.state, Path("Python 3/pythonw.exe"))
        self.assertIn("background.py",self.command)
        self.assertEqual(self.launch.call_args.args[0][-1],"background")
        self.assertEqual((host.DATA/"background.py").read_bytes(),Path(host.__file__).read_bytes())
        self.assertTrue((host.DATA/"background.enabled").is_file())
        self.assertEqual(host.load_state(),self.state)
        self.assertEqual((self.root/".env").read_text(),"APP_PORT=8080")
        setup.disable()
        self.assertIsNone(self.command)
        self.assertFalse((host.DATA/"background.enabled").exists())
        self.assertEqual(host.load_state(),self.state)

    def test_enrollment_cannot_replace_another_project(self):
        self.command="other"
        with self.assertRaises(RuntimeError):
            setup.install(self.state,Path("pythonw.exe"))
        self.assertEqual(self.command,"other")
        self.launch.assert_not_called()

    def test_changed_architecture_rejected(self):
        (self.root/"compose.yaml").write_text("name: other")
        with self.assertRaises(RuntimeError):
            setup.select_installation(self.root)
        self.launch.assert_not_called()

    def test_launch_failure_cancels_registration(self):
        self.launch.side_effect=OSError("cannot launch")
        with self.assertRaises(OSError):
            setup.install(self.state,Path("pythonw.exe"))
        self.assertIsNone(self.command)
        self.assertFalse((host.DATA/"background.enabled").exists())

    def test_check_only_refreshes_offer(self):
        seen=[]
        def exchange(state,offer):
            seen.append(offer)
            if len(seen)==1:
                return dict(ticket=offer["ticket"],version="1.2.1",action="check")
            if len(seen)==3:
                raise StopIteration
        with patch.object(host,"exchange",exchange), patch.object(host,"switch") as switch, \
             patch.object(host,"github",side_effect=[("1.2.1","a"*40),("1.2.2","b"*40)]):
            (host.DATA/"background.enabled").touch()
            with self.assertRaises(StopIteration):
                host.watch(self.state,background=True)
            switch.assert_not_called()
        self.assertTrue(seen[1]["busy"])
        self.assertNotEqual(seen[0]["ticket"],seen[2]["ticket"])
        self.assertEqual(seen[2]["latest"],"1.2.2")
        self.assertEqual(seen[2]["mode"],"background")
        self.assertIsNone(host.authorize(dict(ticket=seen[2]["ticket"],version="1.2.0",action="check"),seen[2],"1.2.1"))

    def test_docker_delay_and_stop(self):
        flag=host.DATA/"background.enabled"
        flag.touch()
        attempts=[]
        def attempt():
            if attempts:
                flag.unlink()
            else:
                attempts.append("Docker not ready")
                raise OSError("docker")
        with patch.object(host,"background_session",side_effect=attempt) as launch, \
             patch.object(host.time,"sleep") as pause,patch.object(host.logging,"basicConfig"), \
             patch.object(host.logging,"warning"),patch.object(host,"RotatingFileHandler"):
            host.background()
        self.assertEqual(launch.call_count,2)
        pause.assert_called_once_with(5)

    def test_restart_uses_previously_active_slot(self):
        host.save(self.state)
        with patch.object(host,"start") as start,patch.object(host,"watch") as watch:
            host.background_session()
        start.assert_called_once_with(self.state["active"])
        watch.assert_called_once_with(self.state,background=True)


if __name__=="__main__":
    unittest.main()

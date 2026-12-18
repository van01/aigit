"""Keep Aside interactive while draining echoed output during long input."""
import os
import pty
import select
import signal
import subprocess
import sys
import termios

master, slave = pty.openpty()
child = subprocess.Popen(sys.argv[1:], stdin=slave, stdout=slave, stderr=slave,
                         start_new_session=True)
os.close(slave)
os.set_blocking(master, False)
pending = bytearray()

def stop(*_):
    raise SystemExit()

signal.signal(signal.SIGTERM, stop)
try:
    while child.poll() is None:
        readers, writers, _ = select.select(
            [master, sys.stdin.fileno()], [master] if pending else [], [], 1)
        for fd in readers:
            try:
                data = os.read(fd, 65536)
            except BlockingIOError:
                continue
            except OSError:
                data = b""
            if not data:
                raise SystemExit()
            if fd == master:
                sys.stdout.buffer.write(data)
                sys.stdout.buffer.flush()
            else:
                pending.extend(data)
        if writers:
            attrs = termios.tcgetattr(master)
            attrs[3] &= ~(termios.ECHO | termios.ICANON)
            termios.tcsetattr(master, termios.TCSANOW, attrs)
            try:
                count = os.write(master, pending[:256])
                del pending[:count]
            except BlockingIOError:
                pass
finally:
    child.terminate()
    try:
        child.wait(timeout=3)
    except subprocess.TimeoutExpired:
        child.kill()
        child.wait()
    os.close(master)

#!/usr/bin/env python3
"""Mirror the extension to E: once, or whenever source files change."""
import argparse
import os
from pathlib import Path
import subprocess
import time

SOURCE = Path(__file__).resolve().parent.parent
DESTINATION = Path('/mnt/e/thoughtgraph')
EXCLUDED = {'.git', '.agents', '.aws', '.codex', '.claude', '.DS_Store', '__pycache__'}


def snapshot():
    result = {}
    for root, directories, files in os.walk(SOURCE):
        directories[:] = sorted(name for name in directories if name not in EXCLUDED)
        for name in files:
            if name in EXCLUDED:
                continue
            path = Path(root) / name
            try:
                stat = path.lstat()
            except FileNotFoundError:
                continue
            result[str(path.relative_to(SOURCE))] = (stat.st_mtime_ns, stat.st_size)
    return result


def sync():
    # Never create /mnt/e on the Linux filesystem if the Windows mount is absent.
    if not os.path.ismount('/mnt/e'):
        raise RuntimeError('E: is not mounted at /mnt/e; retrying when available')
    if not (SOURCE / 'manifest.json').is_file():
        raise RuntimeError('Extension source manifest is missing; sync cancelled')
    DESTINATION.mkdir(exist_ok=True)
    command = ['rsync', '-rlt', '--omit-dir-times', '--delete-delay']
    command.extend('--exclude=' + name for name in sorted(EXCLUDED))
    command.extend([str(SOURCE) + '/', str(DESTINATION) + '/'])
    subprocess.run(command, check=True)
    print(time.strftime('%Y-%m-%d %H:%M:%S'), 'Synced to', DESTINATION, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--watch', action='store_true', help='Keep watching for changes')
    args = parser.parse_args()
    if not args.watch:
        sync()
        return
    previous = None
    while True:
        try:
            current = snapshot()
            if current != previous:
                # Wait for a short burst of editor writes to settle.
                time.sleep(0.4)
                current = snapshot()
                sync()
                previous = current
        except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
            print('Sync failed:', error, flush=True)
            time.sleep(4)
        time.sleep(1)


if __name__ == '__main__':
    main()

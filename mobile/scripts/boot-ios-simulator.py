"""Select an available iPhone and bound first-boot time in hosted CI."""
import json
import re
import subprocess
import sys

data = json.loads(subprocess.check_output(
    ["xcrun", "simctl", "list", "devices", "available", "-j"], text=True))
choices = []
for runtime, devices in data["devices"].items():
    match = re.search(r"iOS-(\d+)(?:-(\d+))?", runtime)
    if not match:
        continue
    version = (int(match[1]), int(match[2] or 0))
    for device in devices:
        if device.get("isAvailable") and device["name"].startswith("iPhone"):
            # Prefer the established iOS18 runtime for the first CI boot.
            score = (version[0] == 18, version, device["name"] == "iPhone 16")
            choices.append((score, runtime, device))
if not choices:
    raise SystemExit("No available iPhone simulator runtime installed")
_, runtime, device = max(choices, key=lambda item: item[0])
print(f"Selected {device['name']} / {runtime} / {device['udid']}", file=sys.stderr)
try:
    if device["state"] != "Booted":
        subprocess.run(["xcrun", "simctl", "boot", device["udid"]],
                       check=True, timeout=30, stdout=sys.stderr, stderr=sys.stderr)
    subprocess.run(["xcrun", "simctl", "bootstatus", device["udid"], "-b"],
                   check=True, timeout=180, stdout=sys.stderr, stderr=sys.stderr)
except subprocess.TimeoutExpired as error:
    raise SystemExit(f"Simulator boot exceeded the CI time limit: {error}") from error
print(device["udid"])

#!/bin/sh
# BusyBox. No execution of vendor utilities or access to raw flash.
export PATH=/bin:/sbin:/usr/bin:/usr/sbin
uname -a
cat /proc/version /proc/mtd /proc/mdstat /proc/loadavg /proc/swaps
grep -Ei 'Hardware|Processor|Features|model name|CPU architecture' /proc/cpuinfo
grep -E 'MemTotal|MemFree|MemAvailable|Cached|SwapFree' /proc/meminfo
grep -E '^/dev/md' /proc/mounts
df -k /mnt/HD/HD_a2
for f in /sys/block/md1/md/array_state /sys/block/md1/md/degraded /sys/block/md1/md/sync_action /sys/class/hwmon/hwmon*/fan*_input /sys/class/hwmon/hwmon*/temp*_input /sys/class/thermal/thermal_zone*/temp; do
    if [ -r "$f" ]; then echo "$f"; cat "$f"; fi
done
for disk in /dev/sda /dev/sdb; do
    if command -v smartctl >/dev/null && [ -b "$disk" ]; then smartctl -n standby -H -A "$disk"; fi
done
for f in /usr/sbin/fw_upgrade /usr/sbin/upload_firmware /usr/sbin/chk_update_firmware /usr/local/modules/script/fw_upgrade /usr/local/sbin/updateFirmwareFromFile.sh; do
    echo "TOOL $f"
    [ -f "$f" ] || { echo missing; continue; }
    ls -l "$f"
    sha256sum "$f"
    # Only emit operation names, never embedded credentials or arguments.
    strings "$f" | grep -Eo 'nandwrite|nanddump|flash_erase(all)?|fw_setenv|fw_printenv|/dev/mtd[0-9]+|/dev/md[0-9]+|mkfs|mdadm|parted|reboot|uImage|ramdisk|sha256sum|md5sum|openssl|kexec|tftpboot|fw_upgrade|upload_firmware|chk_update_firmware' | sort -u
done
grep -q '^/dev/md1 /mnt/HD/HD_a2 ' /proc/mounts || exit 11
cd /mnt/HD/HD_a2/WD_Firmware_Backup || exit 12
for f in *; do
    if [ ! -f "$f" ] || [ -L "$f" ]; then continue; fi
    case "$f" in *[!A-Za-z0-9._-]*|-*) continue;; esac
    line=$(sha256sum "$f") || exit 13
    echo "HASH $line"
done
exit 0

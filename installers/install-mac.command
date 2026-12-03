#!/bin/bash
# Installs the {{APP}} Word add-in for the current user.
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
WEF="$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef"
mkdir -p "$WEF"
cp "$DIR/manifest.xml" "$WEF/{{APP}}.manifest.xml"
echo
echo "Khmer Word Break installed."
echo "Quit Word completely (Cmd+Q), reopen it, then go to"
echo "Home > Add-ins (or Insert > My Add-ins) and choose Khmer Word Break."
echo
read -n 1 -s -r -p "Press any key to close..."

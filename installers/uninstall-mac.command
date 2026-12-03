#!/bin/bash
rm -f "$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef/{{APP}}.manifest.xml"
echo "Khmer Word Break removed. Restart Word."
read -n 1 -s -r -p "Press any key to close..."

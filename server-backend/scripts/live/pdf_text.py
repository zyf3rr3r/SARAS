import sys

import pypdf

reader = pypdf.PdfReader(sys.argv[1])
print("\n".join(page.extract_text() or "" for page in reader.pages))

# The pictures, files, quotes, links and questions of a chat

Your user has a list of all of them in the tab Resources. `circus resources` gives it to you, from the whole chat, also from the part
that is not in your context any more.

- `circus resources ls` lists them with their full paths and with the answers of your user. Words after it search, and `--kind` takes
  one kind, such as `circus resources ls lamp --kind picture`.
- `circus resources export <path>` saves them. The end of the path chooses the form:
  - `/tmp/shop.zip` gets the files and the lists in one archive.
  - `/tmp/shop/` gets the same as a folder.
  - `/tmp/shop.md` or `/tmp/shop.json` gets only the list.
- Words and `--kind` work here too, such as `circus resources export /tmp/links.md --kind link`, or
  `circus resources export /tmp/out/ plan.md` for one file.

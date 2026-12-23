# Leaky_Metadata

`writeup` · `ai security` · `2026-11` · `redreaper ctf 2026`

![A crate marked MODEL and ZIP. Water leaks from a crack, and a gold key lies in the puddle](leaky-metadata.px.png)

A shared AI model file still has its build notes inside. One note explains how a secret key is made, and the two values it needs are in two other notes. The solve reads them without loading the model, because loading an unknown model can run its code.

An AI agent did the reading. I did the solve.

## The problem in one picture

`model.pt` looks like one file of weights. It is a zip archive, and somebody forgot to clean it:

```text
 model.pt (zip)
 ├── model/data.pkl ................... pickle: structure and "meta"
 │                                       └─ commit_salt        (2)
 ├── model/data/0 .. 5 ................ the weights
 └── model/extra/
     ├── build_manifest.json .......... build_id               (1)
     │                                  staging_key            (bait)
     └── deploy.log ................... the recipe             (3)

 flag.enc
 ├── token 0  ◀── opens with staging_key ── decoy
 └── token 1  ◀── opens with the real key ── flag
```

## Step 1: Do not load the model

The normal way to open this file is `torch.load()`. A `.pt` file holds a **pickle**, and a pickle is not only data. It is a small program for rebuilding objects, and it can call functions. Loading a file from a stranger can run the stranger's code.

There is a safe way: read the instructions without doing them.

```text
 torch.load()      reads an instruction ──▶ does it
 pickletools       reads an instruction ──▶ prints it
```

So I used `zipfile` for the archive and `pickletools` for the pickle.

## Step 2: Collect the three notes

**The recipe**, from `deploy.log`:

```text
fernet_key = urlsafe_b64encode(sha256(build_id + ':' + commit_salt).digest())
```

**The first value**, from `build_manifest.json`: `build_id = "rel-2026.04.27-b4471"`.

**The second value** is not there, but the manifest says where it went: `commit_salt moved to checkpoint meta`. "Checkpoint meta" is the `meta` part of the pickle. The list of instructions shows the name, and the next text constant is its value:

```text
 ...
 BINUNICODE  'commit_salt'
 BINUNICODE  '7c1e09d4ab52f3e8'      ◀── the value
 ...
```

The manifest also has a `staging_key`, ready to use. It does open something: token 0, which says `RxR{n0t_th1s_0n3_st4g1ng_k3y_1s_4_d3c0y}`. A key that is lying in the open and works at once deserves some doubt.

## Step 3: Follow the recipe

```text
 "rel-2026.04.27-b4471" + ":" + "7c1e09d4ab52f3e8"
                │
                ▼  SHA-256
 b9e1eb0552315ac27172973b31ba4d2e3fd1a240ab7026818c485795fb27d13d
                │
                ▼  base64, URL-safe
 ueHrBVIxWsJxcpc7MbpNLj_RokCrcCaBjEhXlfsn0T0=
```

Why these two steps? A Fernet key must be exactly 32 bytes, written in base64. SHA-256 gives exactly 32 bytes from a text of any length.

Hashing does not make the secret stronger here. A hash is only as secret as its input, and the input is in the file that everybody gets.

Fernet also signs each token. With a wrong key, decryption gives an error and not garbage. So the solver tries the key on both tokens and keeps the one that opens.

## The full solver

```python
#!/usr/bin/env python3
# Usage: python3 -I solve.py "<challenge_dir>"
import sys, json, zipfile, pickletools, hashlib, base64
from cryptography.fernet import Fernet

d = sys.argv[1]
z = zipfile.ZipFile(f"{d}/model.pt")

manifest = json.loads(z.read("model/extra/build_manifest.json"))
build_id = manifest["build_id"]

# Pull string constants out of the pickle without executing it
strs = [arg for op, arg, _ in pickletools.genops(z.read("model/data.pkl"))
        if op.name == "BINUNICODE"]
commit_salt = strs[strs.index("commit_salt") + 1]

key = base64.urlsafe_b64encode(
    hashlib.sha256(f"{build_id}:{commit_salt}".encode()).digest())

for tok in open(f"{d}/flag.enc").read().split():
    try:
        print(Fernet(key).decrypt(tok.encode()).decode())
    except Exception:
        pass  # token 0 is the staging_key decoy
```

Output:

```
RxR{m3t4d4t4_n3v3r_l13s}
```

## What I learned

- A model file is an archive and a program. List it before you load it.
- "Moved to" in a note is a pointer. It says that a secret still exists, and where.
- The fix is on the build side: publish the weights in a format with no code, and leave the build notes out.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```
RxR{m3t4d4t4_n3v3r_l13s}
```

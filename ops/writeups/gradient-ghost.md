# gradient_ghost_bundle

`writeup` · `ai security` · `2026-11` · `redreaper ctf 2026`

![A ghost above four computers. Its belly is a grid of green and red squares, and a line joins it to the fourth computer](gradient-ghost.px.png)

A federated-learning run leaked the updates of its clients. One client hid an AES key in two of them, as the signs of 64 weights that look like noise. A wrong length in the log shows which updates were changed, and a published random seed shows where to look.

An AI agent did the reading. I did the solve.

## The problem in one picture

In federated learning, each client trains on its own data and sends only its **gradient**: a table of small numbers that says how to change the model. Random noise is added (differential privacy), so that nobody can read private data from the table.

```text
 client 1 ──┐
 client 2 ──┤  gradients + noise          model
   ...      ├───────────────────▶ server ───────▶ next round
 client 4 ──┘        │
     │               └─ also writes a log:
     │                  "length of my update: 0.898626"
     └─ hides 64 bits in two updates AFTER it wrote the length
```

The files are 128 gradient tables (`gradients.npz`), a log (`training_metadata.json`) and `encrypted_flag.bin`. The questions are: which table was changed, where in the table, and how do the numbers become a key?

## Step 1: Find the changed tables

The log gives `reported_l2` for every table. The L2 norm is the length of a table when you see it as one long arrow: square every number, add them, take the root. Change a few numbers, and the length changes too. So compute all 128 lengths again:

| Table | Reported | Actual |
|---|---|---|
| `client_04`, round 1 | 0.898626 | 1.010588 |
| `client_04`, round 2 | 0.895678 | 1.003184 |
| the other 126 | | match |

Only two are wrong, both for the layer `fc1.weight`. The notes in the log say that client 4 had uploads "retried during rounds 1 and 2", which fits.

The size of the error also says something. Squared lengths add up, so the extra energy in the first table is:

```text
 1.010588^2 - 0.898626^2  =  1.0213 - 0.8075  =  0.2138
```

The log has a second number, `coords_per_update: 64`. Divide 0.2138 by 64 and take the root: about 0.058. So if 64 weights were changed, each one is now near ±0.06.

## Step 2: Why you cannot just look for big numbers

A normal weight in this table is about 0.016 in size, so 64 weights of 0.06 should be easy to see. They are not:

```text
 size of a weight
 0.00 ──────────── 0.02 ──────────── 0.05 ────── 0.07 ─ 0.073
 [==== normal weights, most of 1984 ====·······················]
                                       [ 64 changed ]
                                       0.050 .. 0.070
```

The largest normal weight is 0.073, bigger than every changed one. The noise has a long tail, and the changed weights stay inside it. If you sort by size and take the top 64, you get some of each, and one wrong bit gives a wrong key. The picture shows it better. Each square is one weight, and brighter means bigger:

![Two maps of the same 64 by 32 table of weights. The first looks like plain noise. The second marks 64 squares in green or red](gradient-ghost-weights.px.png)

The top map is the real first table. The bottom map is the same table with only the 64 right squares marked, green for positive and red for negative. Nothing in the top map gives them away.

## Step 3: Let the seed say where

The log also describes the "secure aggregation" sampler: `numpy.random.default_rng` with seed `1979290018`. A seeded generator is not random for a person who has the seed. The same seed gives the same list, every time.

The generator can choose 64 places in several ways, so I tried them and measured the mean size at the chosen places:

| Way to choose | Mean size |
|---|---|
| `permutation(2048)[:64]` | **0.0596** |
| `choice`, `integers`, or later draws | about 0.016, normal |

```text
 seed ──▶ default_rng ──▶ shuffle 0..2047 ──▶ first 64
                                               475, 753, 858, 602, ...
```

A mean of 0.0596 over 64 places cannot be luck, because every one of them is at least 0.050. The same 64 places are high in both tables.

## Step 4: Read the bits

All the sizes are about the same, so the size carries nothing. The sign does: plus is 1, minus is 0. The order is the order of the shuffled list, not the order in the table. Here are the first eight:

| Place | 475 | 753 | 858 | 602 | 206 | 1189 | 443 | 1740 |
|---|---|---|---|---|---|---|---|---|
| Value | +0.050 | -0.060 | -0.066 | -0.070 | +0.053 | -0.065 | +0.053 | +0.068 |
| Bit | 1 | 0 | 0 | 0 | 1 | 0 | 1 | 1 |

`10001011` is `0x8b`, the first byte of the key. Each table gives 64 bits, so two tables give 128, the size of an AES-128 key:

```text
 round 1: 8bef09c142312e8b     round 2: 9b4fb29f26ec1a14
              └──────────── joined ────────────┘
```

## Step 5: Decrypt, and let the cipher check the work

`encrypted_flag.bin` is a 12-byte nonce, the ciphertext and a 16-byte tag, for AES-GCM. The tag is a checksum that only the right key can make. If one bit of the key is wrong, decryption fails with an error. So a result without an error also proves the places, the signs and the order.

## The full solver

```python
#!/usr/bin/env python3
"""gradient_ghost_bundle solver: L2-mismatch -> seeded coords -> sign bits -> AES-GCM key."""
import json, sys
import numpy as np
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

base = sys.argv[1] if len(sys.argv) > 1 else "gradient_ghost_bundle"
grads = np.load(f"{base}/gradients.npz")
meta = json.load(open(f"{base}/training_metadata.json"))

# 1. Find tensors whose actual L2 norm disagrees with the client-reported one
tampered = [e["tensor"] for e in meta["integrity"]["tensor_manifest"]
            if abs(np.linalg.norm(grads[e["tensor"]].astype(np.float64)) - e["reported_l2"]) > 1e-4]
print("tampered:", tampered)

# 2. Secure-agg coordinate sampler: first 64 entries of a seeded permutation
sa = meta["secure_agg"]
size = grads[tampered[0]].size
idx = np.random.default_rng(sa["coordinate_sampler_seed"]).permutation(size)[: sa["coords_per_update"]]

# 3. Sign of each spiked coordinate = one key bit (MSB-first); 2 updates x 64 bits = AES-128 key
key = b"".join(np.packbits((grads[t].ravel()[idx] > 0).astype(np.uint8)).tobytes() for t in tampered)
print("key:", key.hex())

# 4. encrypted_flag.bin = nonce[12] || ciphertext || tag[16], no AAD
blob = open(f"{base}/encrypted_flag.bin", "rb").read()
print(AESGCM(key).decrypt(blob[:12], blob[12:], None).decode())
```

Output:

```text
$ python3 solve/solve_gradient_ghost_bundle.py gradient_ghost_bundle
tampered: ['client_04__round_01__fc1.weight', 'client_04__round_02__fc1.weight']
key: 8bef09c142312e8b9b4fb29f26ec1a14
RxR{gr4d13nts_r3m3mb3r_0cd53a9ba7e8}
```

## What I learned

- A checksum in a log is evidence. It told me which tables, and even how many weights and how big.
- Noise hides values, but it does not hide a place that someone published.
- When data can hide in a number, check the size and the sign separately.

Tools: Python 3, numpy (`default_rng` is PCG64, and its output is stable between versions), `cryptography`.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```
RxR{gr4d13nts_r3m3mb3r_0cd53a9ba7e8}
```

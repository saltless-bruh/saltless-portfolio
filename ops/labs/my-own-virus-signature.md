# My own virus signature

`lab` · `malware detection` · `2025-05` · `university security courses`

![Paper files on a conveyor belt pass under a scanner, and one of them lights up red](my-own-virus-signature.px.png)

An antivirus knows millions of bad files. I wanted to see what "knows" means, so I gave ClamAV a rule of my own. It is one line long, and it works.

I did the lab. AI only wrote this page.

## The problem in one picture

```text
              ┌─────────────────────────┐
 a file ────▶ │ does it contain any of  │ ──▶ yes: FOUND, and the rule's name
              │ these byte patterns?    │ ──▶ no:  OK
              └─────────────────────────┘
                 8,707,441 rules, or 1
```

A signature does not understand a file. It looks for bytes, as a search box does.

## Step 1: Install it and get the rules

ClamAV is a free antivirus. On Kali Linux it is one install. The rules are separate, and `freshclam` downloads them.

A background service updates the same rules, so I stopped it first and started it again after:

```text
 sudo systemctl stop clamav-freshclam
 sudo freshclam
 sudo systemctl start clamav-freshclam
```

It ended with `Clamd was NOT notified`. That looks like an error, but it only means that the always-on scanner was not running. The scanner that I started by hand did not need it.

## Step 2: Catch the harmless one

You do not need a real virus to test an antivirus. EICAR publishes a 68-byte text file that does nothing, and scanners report it on purpose.

```text
 sudo clamscan --infected --remove --recursive Test/

 Test/eicar.com.txt: Win.Test.EICAR_HDB-1 FOUND
 Test/eicar.com.txt: Removed.
```

`--remove` deletes what it finds. That is fine in a test folder, and a bad idea on a computer with real work, because a rule can be wrong.

## Step 3: Write the rule

My rule is one line in a file named `Clam_HelloWorld.ndb`:

```text
 Clam_HelloWorld : 0 : * : 68656c6c6f * 776f726c64
 │                 │   │   │          │ │
 │                 │   │   h e l l o  │ w o r l d
 │                 │   │              └── then anything, of any length
 │                 │   └── anywhere in the file
 │                 └── in any type of file
 └── the name to print
```

The real line has no spaces. I added them here so that the parts are easy to see. The text is written as hex, two characters for each letter, because most files are not text.

## Step 4: Try it

I wrote `hello world` in a text file, and used my rule only:

```text
 clamscan -d Clam_HelloWorld.ndb test.txt

 test.txt: Clam_HelloWorld.UNOFFICIAL FOUND
```

ClamAV adds `UNOFFICIAL` to every rule that it did not make itself. So you can always see whose claim it is.

The two scans also show the price of knowing more. Each one checked a single tiny file:

```text
 all the rules   8,707,441   23.114 seconds
 my rule                 1    0.008 seconds
```

Almost all of that time goes to loading the rules, and not to the file.

## Why it worked, and why it is a bad rule

It matched because the bytes were there. The same rule would also report this page, and many a beginner's first program. A match is not a proof.

It is easy to avoid too. Write the text backwards, or compress it, and the bytes are different.

## How to write a better rule

- Pick bytes that only the bad file has, such as an odd spelling or a strange file name.
- Use more than one pattern, and require all of them.
- Run the rule on a large set of clean files first. A false alarm that deletes a file does damage too.
- Do not depend on signatures alone. A new file has no signature yet.

The tools: [ClamAV signatures](https://docs.clamav.net/manual/Signatures.html) and the [EICAR test file](https://www.eicar.org/download-anti-malware-testfile/).

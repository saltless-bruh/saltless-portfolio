# Two letters in empty space

`lab` · `disk forensics` · `2024-05` · `university security courses`

![A black floppy disk with a letter rising out of an empty, dotted space on it, under a magnifying glass](letters-in-empty-space.px.png)

A disk lists two files. Four more were deleted, and a normal file window does not show them. I brought back two of those as complete Word letters, and one of them reads like a threat.

I did the lab. AI only wrote this page.

## The problem in one picture

```text
 what a file window shows          what is on the disk
 ┌──────────────────┐              ┌──────────────────────────────┐
 │ Client Info.mdb  │              │ Client Info.mdb              │
 │ Income.xls       │              │ Billing Letter.doc   deleted │
 └──────────────────┘              │ confirmation.txt     deleted │
                                   │ Income.xls                   │
                                   │ letter1.txt          deleted │
                                   │ Regrets.doc          deleted │
                                   └──────────────────────────────┘
```

The disk is an image: one file that holds every byte of a real disk. This one is 1,474,560 bytes, the size of a floppy disk. It belongs to George Montgomery, a person made up for the exercise.

## Step 1: Open a case

I used Autopsy, a free tool for this work. It asks for a case name, a case number and the name of the examiner before it opens anything. That is dull, and it is the point: a result that nobody can trace is not evidence.

Then I added the image as a data source. Autopsy reads the image and does not write to it.

## Step 2: Look at the deleted files

Autopsy showed all six files, and marked four of them as deleted. I tagged the two Word files as `Recovered office`, so that they would be in the report.

It had also found both letters a second time, with no names. This is called carving: the tool ignores the list of files and looks for bytes that look like the start of a Word document.

```text
 by name      Billing Letter.doc   ◀── from the disk's list of files
 by carving   f0000000_…doc        ◀── from the bytes only
```

## Step 3: Take them out

I exported both files. They are complete Word documents.

- **Billing Letter:** George asks a client for $500 to register a web address. If she does not pay in 30 days, he will keep the address and sell it.
- **Regrets:** he tells another client that every address he wanted is already taken.

## Step 4: Search for a name

A search for `george` looks inside every file, and not only at file names. It found him in all six files, the deleted ones included.

That is more useful than it looks. The spreadsheet and the client list are still on the disk, and the deleted letters explain them.

## Why it worked

When this kind of disk deletes a file, it does two small things. It changes the first letter of the name to a marker, and it marks the space as free. It does not touch the contents.

```text
 before   B I L L I N ~ 1 . D O C  ──▶ starts at block 206, 24,064 bytes
 after    ✗ I L L I N ~ 1 . D O C  ──▶ starts at block 206, 24,064 bytes
          ▲                            ▲
          └── the only change here     └── still says where it is
```

The file lasts until something new is saved over it. Nothing had been saved over these two, so both letters came back without one lost byte.

## How to delete a file so that it stays deleted

- Encrypt the whole disk from the first day. Then the leftovers are noise to anyone without the key.
- On an old disk, overwrite the free space. An empty trash folder is not enough.
- On an SSD, use the erase function of the drive, because overwriting can miss copies.
- If you lost a file by accident, do the opposite: stop using the disk immediately.

The disk image and the exercise are from the book *Guide to Computer Forensics and Investigations*, sixth edition. My course also used the free [digital-forensics-lab](https://github.com/frankwxu/digital-forensics-lab), a good place for more practice.

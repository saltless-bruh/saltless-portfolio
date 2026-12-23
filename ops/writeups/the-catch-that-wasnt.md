# The Catch That Wasn't

`writeup` · `osint` · `2026-11` · `redreaper ctf 2026`

![An aircraft with a loop of hooks behind it flies towards a parachute with a small gold capsule](the-catch-that-wasnt.px.png)

In August 1960, an aircraft caught a falling spy-satellite capsule with hooks on a rope. The challenge wants four small facts about that catch, and each one is easy to confuse with its neighbor. The solve gets each fact from one source and checks it against another.

An AI agent did the reading. I did the solve.

## The problem in one picture

CORONA was the first American photo-reconnaissance satellite. It took pictures on film, and the film had to come back to Earth. A capsule fell from orbit, opened a parachute, and an aircraft had to catch it before it reached the sea.

The aircraft trailed two poles with a loop of rope and hooks between them. The pilot flew just over the parachute, the hooks took hold of it, and the crew pulled the capsule in.

The flag is a template with four empty places:

```text
 rxr{ monkey _ mission _ callsign _ aircraft _ greekword }
        │         │          │          │          │
     literal   number in  the crew's  its short  the letter in
     word      the launch radio name  marking    its catalog name
               ledger
```

## Step 1: Which flight?

The challenge talks about two "August flight cards". Two flights in that month look almost the same:

```text
 August 1960
 10        11        12        18        19
 │         │         │         │         │
 launch    capsule   Echo 1    launch    capsule
 Disc. 13  in the    launched  Disc. 14  caught IN THE AIR
           SEA
 1960      picked    1960      1960      ◀── this one
 Theta     up by     Iota      Kappa
           a ship
```

- **Discoverer 13** came first. It was a test flight with no camera. Its capsule fell into the Pacific, and the ship USNS *Haiti Victory* recovered it. It was the first object recovered from orbit, but nobody caught it.
- **Discoverer 14** is the one. A C-119J of the 6593rd Test Squadron, flown by Capt. Harold E. Mitchell, caught its capsule on 19 August.

The title fits too: Discoverer 13 is the catch that was not.

## Step 2: The four facts

For each fact, the question is: which wrong value looks just as good?

| Place | Value | Easy mistake |
|---|---|---|
| mission | `9009` | `14`, the public name |
| call sign | `pelican9` | the pilot's name |
| aircraft | `037` | the full serial number |
| Greek word | `kappa` | `theta`, from flight 13 |

**Mission 9009.** "Discoverer" was the public cover story. The secret program had its own numbers. The declassified launch list has the line: KH-1 9 = Discoverer 14 = Mission 9009.

**Pelican 9.** The National Reconnaissance Office published interviews with the crews, *CORONA Star Catchers*. Two crew members, Counts and Hill, tell how their crew was "rotated to the Pelican 9 position".

**037.** The same book writes the aircraft as "#037". The tail number is 18037 and the Air Force serial is 51-8037, which are all the same machine:

```text
 serial   51-8037      year 1951, number 8037
 tail      18037       last digit of the year + number
 short       037       what the crew called it
```

A detail in the book ties that aircraft to that day. When Discoverer 14 was launched, the "number-four cylinder in the left engine of #037" had an intake leak. The aircraft almost stayed on the ground.

**Kappa.** At that time, launches had Greek letters in order, starting again each year. So this fact can be calculated and not only looked up:

| Order | Letter | Launch |
|---|---|---|
| 8 | Theta | Discoverer 13, 10 August |
| 9 | Iota | Echo 1, 12 August |
| 10 | **Kappa** | Discoverer 14, 18 August |

The modern catalog number is 1960-010A, and 10 is the place of Kappa in the alphabet. Two independent systems agree.

## Step 3: The word that cost one attempt

My first submission had four correct facts and was wrong. The README lists four fields, but the template has five parts. The word `monkey` is not a hint and not a field. It is part of the flag, exactly as written. The decoy `rxr{monkey_laugh_at_you}` starts the same way, which should have told me.

```python
fields = {
    "mission":  "9009",       # CORONA ledger, Discoverer XIV
    "callsign": "Pelican 9",  # Star Catchers aircrew interviews
    "aircraft": "037",        # C-119J 51-8037 / #18037 -> "037"
    "greek":    "Kappa",      # 1960 Kappa 1
}
flag = "rxr{monkey_%s_%s_%s_%s}" % (
    fields["mission"],
    fields["callsign"].replace(" ", "").lower(),
    fields["aircraft"],
    fields["greek"].lower(),
)
print(flag)  # rxr{monkey_9009_pelican9_037_kappa}
```

## What I learned

- When two events are close together, put them on a time line before you collect facts. Most wrong values come from the neighbor.
- Look for a fact that you can calculate from another one. The Greek letter and the catalog number check each other.
- Read a template by its characters, not by its description.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```
rxr{monkey_9009_pelican9_037_kappa}
```

## References

- NRO, *CORONA Star Catchers: Interviews with the Air Force Aerial Recovery Flight Crews*: https://www.nro.gov/Portals/65/documents/history/csnr/corona/StarCatchersWeb.pdf
- Gunter's Space Page, KH-1 Corona: https://space.skyrocket.de/doc_sdat_t/kh-1.htm
- Wikipedia, Discoverer 13 / Discoverer 14
- National Museum of the USAF, Discoverer XIV fact sheet

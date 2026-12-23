# The Star Outside the Crop

`writeup` · `osint` · `2026-11` · `redreaper ctf 2026`

![A field of stars with HD 96755 at its center, a small crop away from the center, and two enlargements: one blurred blob from the ground, two sharp stars from Hubble](the-star-outside-the-crop.px.png)

The first picture from the Hubble telescope was published as small cut-outs, and the star that the telescope was pointed at is in none of them. The challenge asks for five facts about one cut-out. The hard part is that there are two, and the wrong one looks right.

An AI agent did the reading. I did the solve.

## The problem in one picture

On 20 May 1990, Hubble took its first image: the star cluster NGC 3532. The public did not see the whole exposure. They saw a small part of it, next to the same part from a telescope on the ground.

From the ground, there is one blurred spot. From orbit, there are two stars. That was the point of the comparison. (The drawing on this page shows the idea. The place of the crop is not measured.)

The challenge asks about the crop **and** about the star in the middle of the full exposure, which the crop does not show:

```text
 rxr{ monkey _ id _ first image _ release _ center star _ seconds }
        │      │        │            │           │           │
     literal   which    when it      when it     where the   the longer
     word      picture  was taken    was         telescope   of the two
                                     published   pointed     exposures
```

## Step 1: Which picture?

A search in the ESA/Hubble archive for HD96755 or for Las Campanas (the ground telescope) returns one result: `opo9004a`. It is the famous first-light picture, it has the right star field, and it is the wrong answer.

A search only finds the words that somebody wrote in a record. So I stopped searching and counted instead. The names follow a pattern, `opo` + year + number + letter, so I opened every one from 1990:

| Id | Title | Released |
|---|---|---|
| `opo9004a` | HST WC/PC first light image | 20 May 1990 |
| **`opo9005a`** | **The resolving power of the Hubble Space Telescope** | **22 May 1990** |

The caption of `opo9005a` says that the object is "a double star", which fits the challenge text. The record never names HD96755, so no search for that name can find it.

There is a second test. The challenge has two separate dates:

```text
              image taken      released
 opo9004a     20 May 1990      20 May 1990     same, so why ask twice?
 opo9005a     20 May 1990      22 May 1990     different
```

A puzzle that asks for two dates expects two different dates. My first submissions used `opo9004a`, and this was the sign I had missed.

## Step 2: The five facts

| Field | Value | Source |
|---|---|---|
| id | `opo9005a` | the ESA/Hubble record |
| first image | `19900520` | NASA mission timeline, 20 May 1990 |
| release | `19900522` | the ESA record, and NASA's page agrees |
| center star | `hd96755` | NASA, "Hubble's First Light" |
| seconds | `30` | *Not Yet Imagined*, page 63 |

Two of them have a trap.

**The center star.** ESA describes the object only as "Double Star", and the challenge's monkey says that this pair was the target. It was not. NASA writes that the field was centered on the star HD96755, of magnitude 8.2, and that the crop does not contain it. That is the title of the challenge.

**The exposure.** The camera took the cluster twice:

```text
 time ──▶
 [1 s]                              first exposure
   │◀──── 2 minutes ────▶│
                         [██████ 30 s ██████]    second exposure
                                    │
                                    └─ the published part is from this one
```

A page about the picture gives only one number, and you cannot know which one it is. NASA's history of Hubble's operations describes both exposures and says which one was published.

## Step 3: Put it together

`monkey` is part of the flag, as in the other satellite challenge.

```python
f = ["opo9005a", "19900520", "19900522", "HD 96755".replace(" ", "").lower(), "30"]
print("rxr{monkey_" + "_".join(f) + "}")
```

## What I learned

- A search shows what is described, not what exists. If names follow a pattern, go through the pattern.
- Every field in a question is there for a reason. Two dates that are equal were a warning.
- "What is in the picture" and "what the telescope pointed at" are two different questions.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```
rxr{monkey_opo9005a_19900520_19900522_hd96755_30}
```

## References

- ESA/Hubble opo9005a: https://esahubble.org/images/opo9005a/
- ESA/Hubble opo9004a (wrong candidate): https://esahubble.org/images/opo9004a/
- NASA asset "The Resolving Power of the Hubble Space Telescope": https://science.nasa.gov/asset/hubble/the-resolving-power-of-the-hubble-space-telescope/
- NASA Hubble history timeline (full text): https://science.nasa.gov/mission/hubble/overview/hubble-timeline/hubble-history-timeline-full-text/
- NASA "Hubble's First Light": https://science.nasa.gov/mission/hubble/overview/hubbles-first-light
- *Not Yet Imagined: A Study of Hubble Space Telescope Operations*, ch. 2: https://www.nasa.gov/wp-content/uploads/2020/12/not_yet_imagined_tagged.pdf

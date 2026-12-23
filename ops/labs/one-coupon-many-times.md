# One coupon, many times

`lab` · `race condition` · `2026-03` · `portswigger web security academy`

![A leather jacket on a hanger beside a long fan of identical 20% coupons](one-coupon-many-times.px.png)

A shop sells a jacket for $1337, and I have $50. The coupon gives 20% off and works once. When many copies of the request arrive together, it works many times, and the price falls to $37.62.

I did the lab. AI only wrote this page.

## The problem in one picture

```text
 one at a time                     all together

 A: used before? no                A: used before? no
 A: take 20% off                   B: used before? no
 A: mark as used                   C: used before? no
 B: used before? YES, refuse       A: take 20% off, mark
                                   B: take 20% off, mark
                                   C: take 20% off, mark
```

The shop asks "was it used?" and writes "it was used" in two separate steps. Between them is a short gap. Every request that asks during the gap gets the same answer: no.

## Step 1: See the rule work

I added the jacket and used the coupon `PROMO20`. The total went from $1337.00 to $1069.60. A second try says "Coupon already applied". So the rule is there, and it works for a person who clicks a button.

The request behind the button is small, and this is the one to repeat:

```text
 POST /cart/coupon
 csrf=<token>&coupon=PROMO20
```

## Step 2: First try, too slow

I removed the coupon and sent the request with Burp Intruder, using empty payloads. The status is always 302, so the length is what separates the answers:

| Request | Length | Meaning |
|---|---|---|
| 1 and 2 | 100 | coupon accepted |
| all the others | 158 | already applied |

Two were accepted. This is proof that the gap is real. It is also not enough: two coupons give $855.68. Intruder left time between the requests, so most of them arrived after the gap had closed.

## Step 3: Second try, together

The answer is not more requests. It is less time between them. I put about 30 copies of the request into one group of tabs in Burp Repeater and used **Send group (parallel)**. Burp then holds back the end of every request and releases them together, so the network adds almost no delay between them.

```text
 Intruder    ─A──B──C──D──E──▶       2 land in the gap
 Repeater    ─ABCDEFGHIJ...──▶       about 16 land in the gap
              └─gap─┘
```

## Step 4: Count what happened

The cart now showed a reduction of $1299.38 and a total of $37.62. Each coupon leaves 80% of the price, so the number of uses can be found from the total:

| Uses | Price |
|---|---|
| 0 | $1337.00 |
| 1 | $1069.60 |
| 2 | $855.68 |
| 14 | $58.80 |
| 15 | $47.04 |
| 16 | $37.63 |

One cent of rounding away, that is 16 uses of a coupon that works once. The first price under my $50 is at 15.

## How to fix it

- Make the check and the write one step. In a database, a unique rule on cart and coupon does this: the second insert fails, however fast it arrives.
- Or lock the cart row for the whole operation, so the next request waits.
- Calculate the total from the list of coupons each time. Do not keep a running price that each request changes.
- Test it with parallel requests. A normal test sends one request at a time, and this flaw never shows.

The lab: [Limit overrun race conditions](https://portswigger.net/web-security/race-conditions/lab-race-conditions-limit-overrun), a training target made for this.

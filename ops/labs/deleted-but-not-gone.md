# Deleted, but not gone

`lab` · `information disclosure` · `2026-01` · `portswigger web security academy`

![An open filing cabinet drawer with a key glowing inside it, next to an empty shelf marked CONFIG](deleted-but-not-gone.px.png)

A developer removed the admin password from the code and committed the change. The site also serves its `.git` folder to everyone. Git remembers what was removed, so the fix is the map to the password.

I did the lab. AI only wrote this page.

## The problem in one picture

```text
 commit 1                          commit 2
 "Add skeleton admin panel"        "Remove admin password from config"
 ┌──────────────────────────┐      ┌──────────────────────────────┐
 │ ADMIN_PASSWORD=<secret>  │ ───▶ │ ADMIN_PASSWORD=env('ADMIN_…')│
 └──────────────────────────┘      └──────────────────────────────┘
      still in .git, for                what the developer sees
      anyone who downloads it
```

## Step 1: Find the folder

I opened `/.git` in the browser. The server showed a list of files: `HEAD`, `config`, `objects`, `logs` and the others. This is the complete history of the project, and it was one address away.

## Step 2: Download it, on the second try

`wget -r` downloads a folder and everything in it. My first try failed in a way that is worth knowing:

```text
 wget -r https://<lab>/.git
 ...
 .git/branches: Not a directory
 Cannot write to '.git/branches/index.html'
```

I had left out the `/` at the end. So wget saved the list of files as a **file** named `.git`. After that it could not make a **folder** with the same name.

```text
 wget -r https://<lab>/.git/
                           ▲
                           └── with this, .git is a folder
```

## Step 3: Read the history

The name of the last commit says where to look: `Remove admin password from config`. A good commit message helps everybody, and that includes me.

I opened the folder in git-cola, a window for Git, and used **Undo Last Commit**. It shows the last change as if it had not been committed yet:

```diff
-ADMIN_PASSWORD=<the old password>
+ADMIN_PASSWORD=env('ADMIN_PASSWORD')
```

In a terminal, `git show` prints the same thing with one command and changes nothing.

## Step 4: Use it

The old password still worked for `administrator`. From the admin page I deleted the user carlos, which was the goal of the lab.

The lab gave me a new copy of the site in the middle of this, with a different password. I repeated the download and the undo. The method was the useful part, and not the password.

## Why it worked

The developer did a correct thing: a password belongs in the environment and not in the code. Two things were missing:

- The password was not changed. Once it is in a commit, it is known.
- The `.git` folder was copied to the web server with the site.

## How to fix it

- Change the password first. Cleaning the history comes later, and it does not help with copies that people already have.
- Do not deploy the `.git` folder. Build the site, and copy only the result.
- Refuse every address that starts with a dot on the web server, and turn off folder lists.
- Scan commits for secrets before they are pushed. Tools such as gitleaks do this automatically.

The lab: [Information disclosure in version control history](https://portswigger.net/web-security/information-disclosure/exploiting/lab-infoleak-in-version-control-history), a training target made for this.

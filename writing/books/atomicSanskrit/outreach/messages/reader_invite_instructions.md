# Reader invite instructions (WhatsApp)

The standard invitation message and setup steps for a new advance reader. Both
`friends_advance_reader_whatsapp.md` and its short sibling end with "the
instructions are in the link below" — this is that content, kept in one place so
it does not get retyped per reader and drift.

Fill the values from the reader's entry in `server/invite_roster.json` and
choose the appropriate form of address:

| Placeholder | Where it comes from | Example |
|---|---|---|
| `{{SALUTATION}}` | preferred form of address | `Sampath-ji` |
| `{{SLUG}}` | the entry's key | `bk` |
| `{{EMAIL}}` | the entry's `email` | `gbkansara@gmail.com` |
| `{{GROUP}}` | the entry's `groups[].name` | `as-bk-rs` |

Send only after `./deploy.sh` has run on amrut. The deploy installs the roster,
rebuilds the pages so the reader's group enters `groupsAllowlist`, and runs
`check_roster_sync.py`. Before that, the group is not selectable in the sidebar
— which is the exact condition that sends a new reader to the public group.

## The message

WhatsApp formatting is not standard Markdown: `*asterisks*` are **bold** and
`_underscores_` are _italic_, the reverse of what a Markdown habit produces.

```text
Namaste {{SALUTATION}},

Thank you very much for agreeing to review the book.

Please follow these steps:
1. Open this link: https://secondshanti.org/as/invite/{{SLUG}}
2. Follow the link on the invitation page to create a free Hypothesis account with a username of your choice, or sign in if you already have one. This is separate from the Google sign-in used to access the book.
3. Join the private annotation group called *{{GROUP}}* using the link on the invitation page. Please join before you start commenting.
4. Return to the invitation page, confirm your email as *{{EMAIL}}*, enter your Hypothesis username, and click *Continue*. Please use that email address; a different address goes to manual review.
5. Follow the link to the book, then sign in with Google using *{{EMAIL}}*.
6. You're ready to read. Before leaving a comment, check that *{{GROUP}}* is selected in the annotation sidebar so your comments stay within the private group.

Comments using Hypothesis are ideal, but WhatsApp or email is fine too.

It's the pre-publication manuscript, so please don't circulate it without checking with me.

Thanks so much!
```

For a reader assigned to several groups, list all their groups and ask them to
join each before returning to the invitation form.

## Why joining and selecting the private group matter

A reader who annotates before joining their group posts to Hypothesis's public
group, and four already have. Those annotations are readable by anyone with no
account and no token — on an unpublished manuscript — and they cannot be
relocated afterwards: an annotation belongs to its author, a reply inherits its
parent's group, and `move_annotation.py` refuses both cases. The pipeline now
collects public annotations so they at least reach the dashboard, but the
exposure is permanent. One sentence in the invite prevents it.

## After they sign up

Add `hypothesis_username` to their roster entry. Without it their own notes and
your replies do not reach their reader dashboard, which is how one reader asked
five questions, was answered, and saw an empty page.

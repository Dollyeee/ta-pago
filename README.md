<div align="center">

<img src="docs/assets/icone.png" width="88" alt="">

# Tá Pago

**Workout challenges with your friends. Trained? Post it. Didn't? You'll get called out.**<br>
Check in with a photo, climb a live leaderboard, and nudge whoever still owes today's workout.

[![Download for Android](https://img.shields.io/github/v/release/Dollyeee/ta-pago?label=Download%20for%20Android&style=for-the-badge&color=9d4dff)](https://github.com/Dollyeee/ta-pago/releases/latest)
[![Open on iPhone](https://img.shields.io/badge/iPhone-Open%20the%20web%20app-c7a4ff?style=for-the-badge)](https://dollyeee.github.io/ta-pago/app/)

English · [Português](README.pt-BR.md) · [Website](https://dollyeee.github.io/ta-pago/)

<img src="docs/img/telas.png" width="900" alt="Tá Pago screens: the home with today's card and the week, a challenge with today's bar and the podium, the feed with workout photos and the challenge chat">

</div>

> The app's interface is in Brazilian Portuguese. *"Tá pago"* is Brazilian gym slang for "done": what you say after finishing a workout.

## What it does

- **Challenges with your friends.** Pick how long it lasts and how it scores (days trained, workouts or minutes). Invite people with a link that opens the app already joining the challenge (or use the 6-character code).
- **"Pay" your workout** with a photo from the camera or gallery, the activity and how long it took. A single workout counts for every challenge you're in. You can also import it from your smartwatch, Google Fit or Samsung Health through Health Connect.
- **A live leaderboard** with a podium that updates on everyone's phone as soon as someone posts. When the challenge ends: the final result, who pays the stake, a summary to share with the group and a **rematch** button.
- **Today's bar** shows who already paid today's workout and who still owes it. Tap someone who owes it to **call them out**: they get a notification and it shows up in the chat.
- **Rules and stakes:** a minimum workout length to count, at most one workout per day, and a bet like *"whoever loses buys açaí for everyone"*.
- **Feed, reactions, comments and a chat** for each challenge, all in real time.
- **Notifications** when a friend posts, comments on your workout, writes in the chat or calls you out (each call-out gets a random line), an 8 pm reminder if you haven't trained yet, and a Sunday recap of the week with the group's "deadbeat of the week".
- **A rest day per week** that keeps your streak alive, and nobody can call you out on it.
- **Profile and achievements:** your streak, a map of the last 10 weeks, 11 badges to unlock, and your friends' profiles.
- **13 themes**, 7 of them with their own heading font.
- **Updates itself:** new screens and fixes arrive without reinstalling.

<div align="center">
<img src="docs/img/hoje.png" width="820" alt="Today's bar: Bia, Rafa and Duda already paid today's workout, Léo still owes it; the chat shows Bia calling Léo out">
</div>

## Getting started

1. **Download** `TaPago-x.y.z.apk` from [Releases](https://github.com/Dollyeee/ta-pago/releases/latest) on your Android phone, or send the link over WhatsApp.
   > Since the app isn't on the Play Store, Android asks to allow installing apps from your browser or WhatsApp. Allow it once and tap **Install**.

   **On iPhone:** open [dollyeee.github.io/ta-pago/app](https://dollyeee.github.io/ta-pago/app/) in Safari, tap **Share › Add to Home Screen** and open it from the new icon.
2. **Create your account** with a name, email and password.
3. **Create a challenge** and share the code, or join one with the code a friend sent you.
4. Every time you train, tap **Pagar o treino** (pay the workout). That's it: it's paid.

## Themes

Go to **Perfil › Tema** (profile › theme) and pick one. It changes right away and only on your phone: each friend uses whichever they like. **Cyberpunk** is the default.

<div align="center">
<img src="docs/img/temas.png" width="820" alt="The same challenge in the Lava, Retrô, Ouro, Menta and Floresta themes">
</div>

## FAQ

<details>
<summary><b>Is it free?</b></summary>

Yes. It's an app made for a group of friends, with no ads and nothing to buy.
</details>

<details>
<summary><b>Does it work on iPhone?</b></summary>

Yes, as a web app: open [dollyeee.github.io/ta-pago/app](https://dollyeee.github.io/ta-pago/app/) in Safari and tap **Share › Add to Home Screen**. It opens full screen, gets notifications (iOS 16.4 or newer) and uses the same account as Android. Only the smartwatch import is Android-only. It also runs in any browser on a computer.
</details>

<details>
<summary><b>Is it safe to install an APK from outside the Play Store?</b></summary>

The APK is built in the cloud by Expo straight from this repository's code and signed with the same key every time. Android only asks for permission because it didn't come from the Play Store.
</details>

<details>
<summary><b>Who can see my workouts and photos?</b></summary>

Only the people in the same challenges as you. Each friend only sees what's in the challenges they joined; that's enforced by the database rules, not by the app.
</details>

<details>
<summary><b>I'm not getting notifications.</b></summary>

Check **Perfil › Notificações** (profile › notifications) and allow notifications for Tá Pago in your phone's settings. Some phones also kill apps in the background to save battery; turning that off for Tá Pago helps.
</details>

<details>
<summary><b>I forgot my password.</b></summary>

On the login screen, tap **Esqueci minha senha** (forgot my password). A 6-digit code arrives by email; type it in with a new password and you're back in.
</details>

## How it works

The app is built with Expo (React Native) and Expo Router. The backend is Supabase: Postgres with row-level security deciding who sees what, Realtime to update every phone, Storage for the photos and Auth for accounts. Notifications are sent by the database itself, with triggers that call Expo's push service (Firebase Cloud Messaging on Android) and a scheduled job for the 8 pm reminder. The APK is built with EAS Build and updates arrive through EAS Update. The iPhone version is the same code exported for the web, hosted on GitHub Pages, with notifications through Web Push sent by a Supabase Edge Function.

Every feature in detail, and how to set up your own backend and build the app, is in the [LEIA-ME](LEIA-ME.md) (in Portuguese). What changed in each version is under [Releases](https://github.com/Dollyeee/ta-pago/releases).

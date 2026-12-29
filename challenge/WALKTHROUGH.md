# QuantumShift in two minutes

Before recording, open the [hosted check](https://quantumshift.netlify.app/#/check) and select **Report service**. Keep the [evidence pack](EVIDENCE-PACK.md) open in a second tab. Read only the quoted lines. Leave the results on screen between cues.

## 0:00–0:20 · Can adding a key break a login?

Press **Run 6 checks** immediately. Point to the first two login results as they appear.

> We’re still signing every login with RSA. Today we’re just adding a quantum-safe public key to the list our app reads. Watch what happens to an existing login.

At **Not ready**, pause.

> It worked before. Now the app refuses it.

## 0:20–0:45 · Why test both orders?

Open the report. Show the failed RSA login, then the first paragraph of the evidence pack.

> We tested 27 login libraries using versions from December 2024. Twelve refused a normal login. Two of the twelve failed only when the new key came first. In the December 2026 snapshot, four libraries still failed.

## 0:45–1:10 · Test the update

Return to the report and select **Test the updated sample**. Wait for **Ready** before the last line.

> Here’s the updated app. QuantumShift checks whether it actually uses the new key list. That matters because an app can fetch the list, keep using its old keys, and look fine until it restarts.

> Now the existing login works, and the quantum-safe login works too.

## 1:10–1:40 · Choose when to switch

Open [Switch](https://quantumshift.netlify.app/#/switch), leave the preset times unchanged and press **Test this plan**. Point to the proposed schedule first, then the other two.

> There’s still a timing decision. How long do apps remember the keys, and how long does a login last? QuantumShift uses real test keys and a fast clock to try three schedules across twelve model apps.

> Our plan held. The other two show what happens if we get a time wrong or skip the wait.

## 1:40–2:00 · Show the evidence

Return to the evidence pack and scroll to **Results that went against us**.

> Codex built the login replay. Later it reviewed our checker, found four test apps that wrongly got Ready, and wrote failing tests before the fixes. Try QuantumShift locally on a test copy. Will a valid login survive your next key change?

If the connection stalls, pause the recording and retry the step. For an offline presentation, prepare the [local demo](../README.md#check-your-own-app) in advance. Choose **Check my app**, then **Try a sample app** to start the comparison.

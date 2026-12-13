# SIDEQUEST – Ökonomie

Credits ≈ XP ÷ 2 pro Mission (Tabelle in `game_config.rewards`). Eigene Missionen und Quests sind gedeckelt (5 eigene Missionen, 12 Quests, 600 XP pro Tag), Missionen von Freunden nur pro Auftraggeber (8 pro Tag). Erfolge zahlen einmalig zusammen 7.280 Credits.

Der Shop hat 89 kaufbare Teile für zusammen 42.660 Credits (günstigstes 60, Median 280, teuerstes 3.000). Viele davon schalten sich erst über Level, Missionen oder Duo-Level frei.

Simulation mit den echten Werten (`src/game/economy.test.ts`, ohne Erfolge):

| Spielertyp | pro Tag | nach 7 Tagen | nach 30 Tagen | nach 180 Tagen |
|---|---|---|---|---|
| Gelegentlich: 1 Mission, 2 Gewohnheiten, 1 Freundes-Mission/Woche | ≈ 70 Credits | Level 4 · 470 Cr | Level 7 · 2.000 Cr | Level 16 · 12.050 Cr (28 % des Shops) |
| Aktiv: 2 Missionen, 4 Gewohnheiten, jeden 2. Tag eine Freundes-Mission | ≈ 210 Credits | Level 6 · 1.445 Cr | Level 12 · 6.300 Cr | Level 27 · 37.800 Cr (89 %) |
| Grinder: alles, was die Limits erlauben | ≈ 450 Credits | Level 9 · 3.150 Cr | Level 17 · 13.500 Cr | Level 38 · 81.000 Cr |

Leitplanken, die der Test prüft: In der ersten Woche ist das erste Teil drin. Rang 2 kommt in zwei Wochen. Niemand besitzt den ganzen Shop in zwei Monaten. Aktive besitzen nach einem halben Jahr den Großteil. Level 30 und 50 bleiben Langzeitziele.

Wer an Belohnungen, Limits, Kurven oder Preisen dreht, sieht im Test sofort, ob das Spiel zu zäh oder zu großzügig wird.

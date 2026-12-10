# Research: baseline fares, payment and stations (Phase 7 input)

Collected 10 Dec 2026. For review before anything goes into `public/data/`.

Scope: each operator's **standard** fares and its own student/senior discounts. Promotions and government schemes are left out on purpose (20-baht flat fare, the 2027 17–45 baht cap with Paotang refunds, daily caps and day passes).

How sure each item is:
- **Official**: from the operator's own site or the Royal Gazette.
- **News**: from a news report that quotes an official announcement.
- **Secondary**: from a travel or property site. Needs checking against an official source.
- **Gap**: not found yet.

---

## 1. Summary

| Line | Operator | Standard adult fare | Rule type | How sure |
|---|---|---|---|---|
| BTS Sukhumvit + Silom (core) | BTSC | 17–47 baht by stations | per-station table | Range: news. Table: **gap** |
| BTS extensions | BTSC (for BMA) | 17–45 baht by distance; core + extension trip max 65 | distance / table | News (1 Nov 2025) |
| BTS Gold Line | BTSC / Krungthep Thanakom | 17 baht flat (from 1 Jan 2026) | flat | News |
| MRT Blue | BEM | 17–44 baht by stations (from 3 Jul 2026) | per-station table | **Official** (Royal Gazette, via Thai PBS) |
| MRT Purple | BEM | 14–42 baht by stations | per-station table | Range: secondary. Table: **gap** |
| MRT Yellow (monorail) | EBM | 15–45 baht by stations | per-station table | Range: news. Table: partial |
| MRT Pink (monorail) | NBM | 15–45 baht by stations; branch fares separate | per-station table | Range: news. Table: partial |
| Airport Rail Link | Asia Era One | 15–45 baht by stations | per-station / OD | Range: secondary. Two fares: secondary |
| SRT Dark Red | SRTET | 1.50 baht/km, 12 baht min, 42 max | distance formula | **Official** (srtet.co.th) |
| SRT Light Red | SRTET | same formula, 35 baht max (end to end) | distance formula | **Official** (srtet.co.th) |

---

## 2. Fares by line

### 2.1 BTS Sukhumvit and Silom (core)

- Fare by number of stations, 17 to 47 baht. The 1 Nov 2025 change did not alter core fares: "Those travelling solely on the main concession line will see no change" ([Nation, 22 Oct 2025](https://www.nationthailand.com/news/general/40057166)).
- Per-station table: **gap**. An older guide (2023) gives 17 / 25 / 28 / 32 / 35 / 40 / 45 / 47 for 1–8+ stations ([backpackbob](https://backpackbob.com/bangkok-bts-skytrain)). It is not an official table and may be out of date.
- Which stations are "core": **needs a decision**. Sources disagree on where the extensions start:
  - Nation: Mo Chit–Khu Khot, Bang Chak–Samut Prakan, Pho Nimit–Bang Wa.
  - Nayoo (property blog): Mo Chit–Khu Khot, On Nut–Kheha, Wongwian Yai–Bang Wa ([Nayoo, updated Aug 2026](https://nayoo.co/en/blogs/center/bts-skytrain-fee)).
  - Using Nation's version, the core would be N8 Mo Chit to E9 On Nut and W1 National Stadium to S8 Wongwian Yai.

### 2.2 BTS extensions

- Extension-only trips: start at 17 baht, rise by distance to 45 baht. Trips that cross between core and extension are capped at 65 baht (before: 62). In force from 1 Nov 2025, no end date given ([Nation](https://www.nationthailand.com/news/general/40057166)).
- Per-station or per-km steps: **gap**.

### 2.3 BTS Gold Line

- Flat 17 baht from 1 Jan 2026, up from 16 ([Nation](https://www.nationthailand.com/news/general/40059831)).

### 2.4 MRT Blue

Royal Gazette regulation of 26 May 2026, in force 3 Jul 2026 to 2 Jul 2028 ([Thai PBS Verify, 2 Jun 2026](https://www.thaipbs.or.th/verify/en/content/13302); [Nation](https://www.nationthailand.com/news/general/40066727)).

| Stations travelled | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12+ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Baht | 17 | 20 | 22 | 25 | 27 | 29 | 32 | 34 | 37 | 39 | 42 | 44 |

- Trips that continue onto the Purple Line at Tao Poon: the combined rule is a **gap** (one guide says a 70–71 baht cap for Blue + Purple; not confirmed).

### 2.5 MRT Purple

- 14–42 baht by stations ([mapa-metro, Sep 2026](https://mapa-metro.com/en/thailand/bangkok/bangkok-skytrain-mrt-map.htm)). One source says 16–42.
- Per-station table: **gap**. Needs the MRTA announcement.

### 2.6 MRT Yellow and Pink (monorails)

- Both 15–45 baht by stations, set by the MRTA in 2023 from the 2016 concession (14–42, raised by CPI) ([Prachachat](https://www.prachachat.net/general/news-1492178); [Thai PBS, Yellow fare table](https://www.thaipbs.or.th/news/content/329311)).
- Partial table from Prachachat (ranges because the step depends on the stations): 2 stations 17–21; 8 stations 36–42; 9 stations 39–45; 10 stations 41–45; 12 stations 44–45; 13+ stations 45. So the fare may be by distance between stations, not a fixed step per station. **Needs the full MRTA table.** The Thai PBS Yellow article is the best lead.
- Pink Line Muang Thong Thani branch (PK10–MT01–MT02): 15 baht PK10→MT01, 18 baht PK10→MT02 or MT01→MT02 ([mapa-metro Pink, Sep 2026](https://mapa-metro.com/en/thailand/bangkok/pink-line-bangkok-map.htm)). How the branch adds to a main-line trip: **gap** (a 2025 launch report said +8 baht when coming from the main line).
- Pink ↔ Yellow have no shared station; the Purple ↔ Pink transfer at Nonthaburi Civic Center refunds the 15-baht entry when the same EMV card is used (mapa-metro). This is a standing operator rule, not a promotion; to confirm.

### 2.7 Airport Rail Link

- 15–45 baht by stations ([Wikipedia](https://en.wikipedia.org/wiki/Airport_Rail_Link_(Bangkok)); [mapa-metro](https://mapa-metro.com/en/thailand/bangkok/airport-rail-link-bangkok-map.htm)).
- Known pairs: A1 Suvarnabhumi → A6 Makkasan 35; A1 → A8 Phaya Thai 45.
- These fit "15 baht for 1 station, +5 per extra station, max 45" (15/20/25/30/35/40/45). **Not confirmed**; needs the operator's table.
- Express service (90 baht) has been suspended since 2014. Ignore it.

### 2.8 SRT Red Lines (Dark Red and Light Red)

From the operator's fare page ([srtet.co.th](https://www.srtet.co.th/en/fare-timetable), page dated 10 Dec 2026):
- Rule: 1.50 baht per km. Minimum 12 baht.
- Krung Thep Aphiwat → Rangsit (Dark Red, end to end): adult 42, student 38, senior 21.
- Krung Thep Aphiwat → Taling Chan (Light Red, end to end): adult 35, student 31, senior 17.
- Exact rounding and the km between each station: **gap**. A station-by-station matrix exists at stations; I could not get it online.

---

## 3. Student, senior and child discounts (operator rules only)

| Line | Student | Senior | Child | Card / proof | How sure |
|---|---|---|---|---|---|
| BTS core + extensions | 30% off (under 23; Nation groups children with students) | 50% off (60+) | see student | Rabbit student / senior card | News |
| BTS Gold | **gap** | **gap** | **gap** | | |
| MRT Blue, Purple | **gap** (the Gazette lists exempt groups but the article doesn't say which) | **gap** | **gap** | | |
| MRT Yellow, Pink | **gap** ("most concessions require Thai documents", mapa-metro) | **gap** | **gap** | | |
| Airport Rail Link | none found | none found | none found | | Secondary |
| SRT Red Lines | about 10% off (42→38, 35→31) | 50% off (42→21, 35→17) | **gap** | **gap** | Official prices, % worked out by me |

Older sources say the BTS senior discount is for Thai citizens only. Not confirmed for 2026.

---

## 4. Payment methods (what the gates accept today)

| Line | Cash / single ticket | Rabbit | Bank card tap (EMV) | Mangmoom | Notes |
|---|---|---|---|---|---|
| BTS Sukhumvit, Silom | Yes | Yes | No | No | Several 2026 guides agree; one checked 16 Oct 2026 ([asiaroamer](https://asiaroamer.com/en/bangkok/bangkok-bts-mrt-guide/)) |
| BTS Gold | Yes | Yes | No | No | Secondary |
| MRT Blue, Purple | Token now; QR ticket from 1 Jan 2027 | No | Yes | Yes | Old MRT cards stopped 1 Jun 2026 ([Nation](https://www.nationthailand.com/news/general/40066666)); tokens end 1 Jan 2027 ([deeparrival](https://deeparrival.com/news/bangkok-mrt-tokens-end-january-1-2027-contactless-qr-tickets/)) |
| MRT Yellow, Pink | Yes | Yes | Yes | **gap** | mapa-metro says Rabbit works on Yellow; to confirm |
| Airport Rail Link | Yes (token) | No | Yes, since 8 Nov 2025 (Visa, Mastercard, JCB, UnionPay) | **gap** | Phone tap (Google/Samsung Wallet) from 1 Dec 2026 ([Thaiger](https://thethaiger.com/news/bangkok/airport-rail-link-adds-tap-to-pay-by-phone-from-december-1)) |
| SRT Red Lines | Yes | **gap** | Yes | **gap** | |

Other things that may affect the data soon:
- ARL operator contract: temporary deal runs 1 Oct 2026 to 31 Jan 2027. Fares or payment could change after that.
- BTS gates: EDC card readers are being added for the 2027 scheme. Not a baseline change yet.

---

## 5. Stations

Source: Wikipedia line pages, read 10 Dec 2026. Codes for the BTS lines came from the station icons, not the text. Thai names marked † came from a summary, not the page text, and need checking. "Interchange" lists open lines only.

Counts of open stations: Sukhumvit 47, Silom 14 (Siam shared), Gold 3, Blue 38, Purple 16, Yellow 23, Pink 30 + 2 branch, ARL 8, Dark Red 10, Light Red 4 (Krung Thep Aphiwat shared with Dark Red).

### 5.1 BTS Sukhumvit (Khu Khot → Kheha)

N24 Khu Khot คูคต · N23 Yaek Kor Por Aor แยก คปอ. · N22 Royal Thai Air Force Museum พิพิธภัณฑ์กองทัพอากาศ · N21 Bhumibol Adulyadej Hospital โรงพยาบาลภูมิพลอดุลยเดช · N20 Saphan Mai สะพานใหม่ · N19 Sai Yud สายหยุด · N18 Phahon Yothin 59 พหลโยธิน 59 · N17 Wat Phra Sri Mahathat วัดพระศรีมหาธาตุ (Pink PK16) · N16 11th Infantry Regiment กรมทหารราบที่ 11 · N15 Bang Bua บางบัว · N14 Royal Forest Department กรมป่าไม้ · N13 Kasetsart University มหาวิทยาลัยเกษตรศาสตร์ · N12 Sena Nikhom เสนานิคม · N11 Ratchayothin รัชโยธิน · N10 Phahon Yothin 24 พหลโยธิน 24 · N9 Ha Yaek Lat Phrao ห้าแยกลาดพร้าว (Blue BL14) · N8 Mo Chit หมอชิต (Blue BL13) · N7 Saphan Khwai สะพานควาย · N5 Ari อารีย์ · N4 Sanam Pao สนามเป้า · N3 Victory Monument อนุสาวรีย์ชัยสมรภูมิ · N2 Phaya Thai พญาไท (ARL A8) · N1 Ratchathewi ราชเทวี · CEN Siam สยาม (Silom) · E1 Chit Lom ชิดลม · E2 Phloen Chit เพลินจิต · E3 Nana นานา · E4 Asok อโศก (Blue BL22) · E5 Phrom Phong พร้อมพงษ์ · E6 Thong Lo ทองหล่อ · E7 Ekkamai เอกมัย · E8 Phra Khanong พระโขนง · E9 On Nut อ่อนนุช · E10 Bang Chak บางจาก · E11 Punnawithi ปุณณวิถี · E12 Udom Suk อุดมสุข · E13 Bang Na บางนา · E14 Bearing แบริ่ง · E15 Samrong สำโรง (Yellow YL23) · E16 Pu Chao ปู่เจ้า · E17 Chang Erawan ช้างเอราวัณ · E18 Royal Thai Naval Academy โรงเรียนนายเรือ · E19 Pak Nam ปากน้ำ · E20 Srinagarindra ศรีนครินทร์ · E21 Phraek Sa แพรกษา · E22 Sai Luat สายลวด · E23 Kheha เคหะฯ

No N6 (code kept for a future station, Sena Ruam).

### 5.2 BTS Silom (National Stadium → Bang Wa)

W1 National Stadium สนามกีฬาแห่งชาติ · CEN Siam สยาม (Sukhumvit) · S1 Ratchadamri ราชดำริ · S2 Sala Daeng ศาลาแดง (Blue BL26) · S3 Chong Nonsi ช่องนนทรี · S4 Saint Louis เซนต์หลุยส์ · S5 Surasak สุรศักดิ์ · S6 Saphan Taksin สะพานตากสิน · S7 Krung Thon Buri กรุงธนบุรี (Gold G1) · S8 Wongwian Yai วงเวียนใหญ่ · S9 Pho Nimit โพธิ์นิมิตร · S10 Talat Phlu ตลาดพลู · S11 Wutthakat วุฒากาศ · S12 Bang Wa บางหว้า (Blue BL34)

### 5.3 BTS Gold

G1 Krung Thon Buri กรุงธนบุรี (Silom S7) · G2 Charoen Nakhon เจริญนคร · G3 Khlong San คลองสาน

### 5.4 MRT Blue (loop + tail)

Travel order: Tha Phra → north → east → south → west back to Tha Phra, then the tail to Lak Song. Tha Phra (BL01) is one station with two platform pairs; riders change trains there to go from the loop to the tail.

BL01 Tha Phra ท่าพระ · BL02 Charan 13 จรัญฯ 13 · BL03 Fai Chai ไฟฉาย · BL04 Bang Khun Non บางขุนนนท์ · BL05 Bang Yi Khan บางยี่ขัน · BL06 Sirindhorn สิรินธร · BL07 Bang Phlat บางพลัด · BL08 Bang O บางอ้อ · BL09 Bang Pho บางโพ · BL10 Tao Poon เตาปูน (Purple PP16) · BL11 Bang Sue บางซื่อ (Red RN01/RW01) · BL12 Kamphaeng Phet กำแพงเพชร · BL13 Chatuchak Park สวนจตุจักร (BTS N8) · BL14 Phahon Yothin พหลโยธิน (BTS N9) · BL15 Lat Phrao ลาดพร้าว (Yellow YL01) · BL16 Ratchadaphisek รัชดาภิเษก · BL17 Sutthisan สุทธิสาร · BL18 Huai Khwang ห้วยขวาง · BL19 Thailand Cultural Centre ศูนย์วัฒนธรรมแห่งประเทศไทย · BL20 Phra Ram 9 พระราม 9 · BL21 Phetchaburi เพชรบุรี (ARL A6) · BL22 Sukhumvit สุขุมวิท (BTS E4) · BL23 Queen Sirikit National Convention Centre ศูนย์การประชุมแห่งชาติสิริกิติ์ · BL24 Khlong Toei คลองเตย · BL25 Lumphini ลุมพินี · BL26 Si Lom สีลม (BTS S2) · BL27 Sam Yan สามย่าน · BL28 Hua Lamphong หัวลำโพง · BL29 Wat Mangkon วัดมังกร · BL30 Sam Yot สามยอด · BL31 Sanam Chai สนามไชย · BL32 Itsaraphap อิสรภาพ · (BL01 Tha Phra again) · BL33 Bang Phai บางไผ่ · BL34 Bang Wa บางหว้า (BTS S12) · BL35 Phetkasem 48 เพชรเกษม 48 · BL36 Phasi Charoen ภาษีเจริญ · BL37 Bang Khae บางแค · BL38 Lak Song หลักสอง

Data note: the seed data calls BL26 "Silom"; the page spells it "Si Lom".

### 5.5 MRT Purple (Khlong Bang Phai → Tao Poon)

PP01 Khlong Bang Phai คลองบางไผ่ · PP02 Talad Bang Yai ตลาดบางใหญ่ · PP03 Sam Yaek Bang Yai สามแยกบางใหญ่ · PP04 Bang Phlu บางพลู · PP05 Bang Rak Yai บางรักใหญ่ · PP06 Bang Rak Noi Tha It บางรักน้อย-ท่าอิฐ · PP07 Sai Ma ไทรม้า · PP08 Phra Nang Klao Bridge สะพานพระนั่งเกล้า · PP09 Yaek Nonthaburi 1 แยกนนทบุรี 1 · PP10 Bang Krasor บางกระสอ · PP11 Nonthaburi Civic Center ศูนย์ราชการนนทบุรี (Pink PK01) · PP12 Ministry of Public Health กระทรวงสาธารณสุข · PP13 Yaek Tiwanon แยกติวานนท์ · PP14 Wong Sawang วงศ์สว่าง · PP15 Bang Son บางซ่อน (Light Red RW02) · PP16 Tao Poon เตาปูน (Blue BL10)

### 5.6 MRT Yellow (Lat Phrao → Samrong)

YL01 Lat Phrao ลาดพร้าว (Blue BL15) · YL02 Phawana ภาวนา · YL03 Chok Chai 4 โชคชัย 4 · YL04 Lat Phrao 71 ลาดพร้าว 71 · YL05 Lat Phrao 83 ลาดพร้าว 83 · YL06 Mahat Thai มหาดไทย · YL07 Lat Phrao 101 ลาดพร้าว 101 · YL08 Bang Kapi บางกะปิ · YL09 Yaek Lam Sali แยกลำสาลี · YL10 Si Kritha ศรีกรีฑา · YL11 Hua Mak หัวหมาก (ARL A4) · YL12 Kalantan กลันตัน · YL13 Si Nut ศรีนุช · YL14 Srinagarindra 38 ศรีนครินทร์ 38 · YL15 Suan Luang Rama IX สวนหลวง ร.9 · YL16 Si Udom ศรีอุดม · YL17 Si Iam ศรีเอี่ยม · YL18 Si La Salle ศรีลาซาล · YL19 Si Bearing ศรีแบริ่ง · YL20 Si Dan ศรีด่าน · YL21 Si Thepha ศรีเทพา · YL22 Thipphawan ทิพวัล · YL23 Samrong สำโรง (BTS E15)

### 5.7 MRT Pink (Nonthaburi Civic Center → Min Buri) + branch

PK01 Nonthaburi Civic Center ศูนย์ราชการนนทบุรี (Purple PP11) · PK02 Khae Rai แคราย · PK03 Sanambin Nam สนามบินน้ำ · PK04 Samakkhi สามัคคี · PK05 Royal Irrigation Department กรมชลประทาน · PK06 Yaek Pak Kret แยกปากเกร็ด · PK07 Pak Kret Bypass เลี่ยงเมืองปากเกร็ด · PK08 Chaeng Watthana-Pak Kret 28 แจ้งวัฒนะ-ปากเกร็ด 28 · PK09 Si Rat ศรีรัช · PK10 Muang Thong Thani เมืองทองธานี (branch) · PK11 Chaeng Watthana 14 แจ้งวัฒนะ 14 · PK12 Government Complex ศูนย์ราชการเฉลิมพระเกียรติ · PK13 National Telecom โทรคมนาคมแห่งชาติ · PK14 Lak Si หลักสี่ (Dark Red RN06) · PK15 Rajabhat Phranakhon ราชภัฏพระนคร · PK16 Wat Phra Sri Mahathat วัดพระศรีมหาธาตุ (BTS N17) · PK17 Ram Inthra 3 รามอินทรา 3 · PK18 Lat Pla Khao ลาดปลาเค้า · PK19 Ram Inthra Kor Mor 4 รามอินทรา ก.ม.4 · PK20 Maiyalap มัยลาภ · PK21 Vacharaphol วัชรพล · PK22 Ram Inthra Kor Mor 6 รามอินทรา ก.ม.6 · PK23 Khu Bon คู้บอน · PK24 Ram Inthra Kor Mor 9 รามอินทรา ก.ม.9 · PK25 Outer Ring Road-Ram Inthra วงแหวนรามอินทรา · PK26 Nopparat นพรัตน์ · PK27 Bang Chan บางชัน · PK28 Setthabutbamphen เศรษฐบุตรบำเพ็ญ · PK29 Min Buri Market ตลาดมีนบุรี · PK30 Min Buri มีนบุรี

Branch (opened 17 Jun 2025): PK10 Muang Thong Thani → MT01 Impact Muang Thong Thani อิมแพ็คเมืองทองธานี → MT02 Lake Muang Thong Thani ทะเลสาบเมืองทองธานี. The page's route map draws MT02 before MT01; the order needs checking.

### 5.8 Airport Rail Link (Phaya Thai → Suvarnabhumi)

A8 Phaya Thai พญาไท† (BTS N2) · A7 Ratchaprarop ราชปรารภ† · A6 Makkasan มักกะสัน† (Blue BL21) · A5 Ramkhamhaeng รามคำแหง · A4 Hua Mak หัวหมาก (Yellow YL11) · A3 Ban Thap Chang บ้านทับช้าง · A2 Lat Krabang ลาดกระบัง · A1 Suvarnabhumi สุวรรณภูมิ

### 5.9 SRT Dark Red (Krung Thep Aphiwat → Rangsit)

RN01 Krung Thep Aphiwat (Bang Sue) กรุงเทพอภิวัฒน์ (Light Red RW01, Blue BL11) · RN02 Chatuchak จตุจักร · RN03 Wat Samian Nari วัดเสมียนนารี · RN04 Bang Khen บางเขน · RN05 Thung Song Hong ทุ่งสองห้อง · RN06 Lak Si หลักสี่ (Pink PK14) · RN07 Kan Kheha การเคหะ · RN08 Don Mueang ดอนเมือง (Don Mueang airport) · RN09 Lak Hok (Rangsit University) หลักหก (มหาวิทยาลัยรังสิต) · RN10 Rangsit รังสิต

### 5.10 SRT Light Red (Krung Thep Aphiwat → Taling Chan)

RW01 Krung Thep Aphiwat กรุงเทพอภิวัฒน์ (Dark Red RN01) · RW02 Bang Son บางซ่อน (Purple PP15) · RW05 Bang Bamru บางบำหรุ · RW06 Taling Chan ตลิ่งชัน

Codes RW03 and RW04 are for stations not built yet. Bang Bamru being open is inferred from the station count (4); to confirm.

---

## 6. Open questions for you

1. **BTS core vs extension boundary:** Nation's list or Nayoo's? This decides which fare applies to trips that touch On Nut, Bang Chak, Wongwian Yai and Pho Nimit.
2. **Per-station tables still missing:** BTS core, BTS extensions, Purple, Yellow/Pink, ARL, and the Red Line km chart. The best sources are the operators' own fare pages or station boards. If you can open them (some are images or Thai PDFs), a photo or link would settle them.
3. **ARL guess:** is "15 + 5 per extra station" acceptable as the working table until confirmed?
4. **Discounts:** MRT, Yellow/Pink, Gold and ARL student/senior rules are not found. Show "standard fare only" for those lines until found?
5. **Blue ↔ Purple and Purple ↔ Pink transfers:** these look like standing rules, not promotions (no second entry fee with the same card). Include them?

## 7. What went into the app (10 Dec 2026)

- **ARL**: 15 baht for 1 station, +5 per extra station, max 45. Confirmed by the product owner (Ramkhamhaeng–Makkasan 15, Ramkhamhaeng–Phaya Thai 25, Phaya Thai–Suvarnabhumi 45).
- **SRT Red Lines**: 12 + 1.50 × track km, km rounded up, max 42. Track km comes from OpenStreetMap. This gives exactly the six official SRTET prices; student 10% off and senior 50% off, with .5 rounded down, match the official student/senior prices.
- **MRT Blue**: official table as in section 2.4, in force 3 Jul 2026 to 2 Jul 2028.
- **Gold Line**: flat 17.
- **BTS**: core table 17 / 17 / 25 / 28 / 32 / 35 / 40 / 45 / 47 (2023 guide), extension table estimated (17 + 3 per station, max 45), core + extension capped at 65. Core = Mo Chit–On Nut and National Stadium–Wongwian Yai (Nation's version). Student 30% off, senior 50% off. Marked as estimates.
- **Purple, Yellow, Pink**: ranges as found; per-station steps estimated. Marked as estimates.
- **Discounts**: lines without sourced student/senior rules show "Fare not available" for those riders.
- **Stations**: all 195 from section 5. Coordinates from the OSM route relations' stop points; every station is within 100 m of its track.
- **Payments**: as section 4. Pink Line Rabbit acceptance and Red Line Rabbit/Mangmoom are still unconfirmed.

## 8. Sources

- Nation, BTS fares from 1 Nov 2025: https://www.nationthailand.com/news/general/40057166
- Nation, Gold Line 17 baht from 1 Jan 2026: https://www.nationthailand.com/news/general/40059831
- Thai PBS Verify, MRT Blue fares from 3 Jul 2026: https://www.thaipbs.or.th/verify/en/content/13302
- Nation, MRT Blue fares: https://www.nationthailand.com/news/general/40066727
- SRTET fare page: https://www.srtet.co.th/en/fare-timetable
- Prachachat, Pink Line fares: https://www.prachachat.net/general/news-1492178
- Thai PBS, Yellow Line fare table: https://www.thaipbs.or.th/news/content/329311
- mapa-metro, MRT overview and Pink Line: https://mapa-metro.com/en/thailand/bangkok/bangkok-skytrain-mrt-map.htm, https://mapa-metro.com/en/thailand/bangkok/pink-line-bangkok-map.htm
- Nayoo, BTS fares 2026: https://nayoo.co/en/blogs/center/bts-skytrain-fee
- Nation, old MRT cards end 1 Jun 2026: https://www.nationthailand.com/news/general/40066666
- Thaiger, ARL phone payments: https://thethaiger.com/news/bangkok/airport-rail-link-adds-tap-to-pay-by-phone-from-december-1
- asiaroamer, BTS payment check: https://asiaroamer.com/en/bangkok/bangkok-bts-mrt-guide/
- Wikipedia line pages (stations): Sukhumvit line, Silom line, Gold Line, Blue Line, Purple Line, Yellow Line, Pink Line, Airport Rail Link, Dark Red Line, Light Red Line

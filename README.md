# MAYG-SMS-BRIDGE-

PWA dashboard na Cloudflare Worker/D1 API inayounganisha dashboard na MAYG-ASSISTANCE ndani ya Termux. PWA haisomi SIM moja kwa moja; Termux ndiyo hushughulikia SMS.

## Vipengele
- PWA ya kuingia kwa token na kuhifadhi session kwenye localStorage.
- Dashboard ya hali ya simu, hali ya AI na matukio ya SMS.
- Foleni ya amri: kuwasha/kusimamisha AI, kutuma SMS, kukabidhi/kurudisha mazungumzo, kufunga session na sync.
- Worker API yenye token hashing SHA-256, sessions zenye muda, roles manager/viewer.
- D1 ya kuhifadhi devices, users, commands na events.
- Ujumbe nyeti hufichwa kwenye dashboard.

## Cloudflare setup
1. Sakinisha Node.js na npm.
2. Endesha npm install.
3. Tengeneza D1: npx wrangler d1 create mayg-sms-bridge.
4. Weka database_id ndani ya wrangler.toml.
5. Endesha npm run db:migrate:remote.
6. Weka secrets: npx wrangler secret put ENROLLMENT_SECRET na npx wrangler secret put SESSION_SECRET.
7. Badilisha ALLOWED_ORIGIN iwe URL halisi ya dashboard.
8. Endesha npm run deploy.

Worker assets hutolewa kutoka public na API iko chini ya /api. PWA na API vinapaswa kuwa same-origin ili session ya browser ifanye kazi bila CORS ya ziada.

## Termux setup
Weka MAYG_BRIDGE_URL, MAYG_DEVICE_ID, MAYG_DEVICE_TOKEN na MAYG_BRIDGE_ENROLLMENT_SECRET kwenye .env ya MAYG-ASSISTANCE. Worker hutumia enrollment secret kusajili hash ya device token. Kisha simu hutuma heartbeat, events, hupoll commands na kurudisha matokeo.

## Token za watumiaji
Baada ya enrollment, mmiliki atume amri ya SMS: .token mpya Jina manager 30
MAYG hutengeneza token, huipeleka Worker, na kumtumia mmiliki kwa SMS. Ingiza token kwenye PWA. Manager anaweza kutuma amri; viewer anaweza kusoma tu.

## API
GET /api/health
POST /api/auth/login; GET /api/auth/me
GET /api/dashboard; GET /api/events; GET /api/commands
POST /api/commands
Device endpoints: /api/device/enroll, heartbeat, events, poll, result, tokens.

## Usalama na mipaka
Weka ENROLLMENT_SECRET kama Worker secret; AI_QUEUE_ENCRYPTION_SECRET ni secret ya ziada inayopendekezwa. Ziwekwe kupitia Cloudflare/GitHub Secrets, si kama maandishi ya kawaida kwenye repository. API keys za AI zibaki kwenye Termux .env. Browser session huhifadhiwa localStorage kama ilivyoombwa; tumia kifaa binafsi. CORS inaruhusu origin moja. Kabla ya production, ongeza rate limiting/WAF, session revocation, retention policy na ukaguzi wa usalama. Command queue inahitaji Termux process na data ya simu viwe online.

## Provider Manager na usalama wa API keys

- Provider Manager inapatikana kwa Admin pekee; API keys husafirishwa kwa Bridge ndani ya payload iliyosimbwa kwa AES-GCM na kuhifadhiwa kwenye .env ya Termux yenye ruhusa za faragha.
- Kabla provider haijahifadhiwa, MAYG hutumia endpoint ya orodha ya modeli ya provider kuthibitisha API key, Base URL na Cloudflare Account ID inapohitajika. Key iliyokataliwa haihifadhiwi kama provider mpya.
- AI_QUEUE_ENCRYPTION_SECRET inapendekezwa iwe secret ya pekee. GitHub Actions inaweza kuiweka kwenye Worker kupitia repository secret MAYG_AI_QUEUE_ENCRYPTION_SECRET; bila hiyo, ENROLLMENT_SECRET hutumika kwa derivation ya funguo za foleni.
- Payload za amri nyeti hufutwa kwenye foleni baada ya sekunde 120 ikiwa kifaa hakijazichukua au hakijarudisha matokeo. API keys hazionyeshwi kwenye orodha ya amri.
- Mfumo huruhusu modeli zenye bei ya input na output iliyo wazi kuwa sifuri, au free-tier ya provider inayowashwa na Admin kwa provider zinazoungwa mkono. Hii si dhamana ya kutokuwa na billing: Admin lazima athibitishe masharti ya akaunti ya provider.

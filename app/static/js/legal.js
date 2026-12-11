/* Legal documents shown at #/terms, #/privacy and #/consent.
   LEGAL_CONFIG holds the operator's name and contact mailbox used in all three. */

window.LEGAL_CONFIG = {
  email: 'ylriad.dev@gmail.com',
  updated: '2026-12-08',
  operator: {
    en: 'Aliya Tutenova, developer of the Service',
    ru: 'Тутенова Алия, разработчик Сервиса',
    kk: 'Тутенова Алия, Сервис әзірлеушісі',
  },
};

window.LEGAL = {
  /* ───────────────────────────── ENGLISH ───────────────────────────── */
  en: {
    terms: {
      title: 'Terms of Use',
      body: `
<h2>1. General</h2>
<p>These Terms govern the use of the AI Location Scout web service (the “Service”), operated by {operator} (the “Operator”). By using the Service, including the demo mode, you accept these Terms. If you do not agree with them, please do not use the Service.</p>

<h2>2. What the Service does</h2>
<p>The Service helps you choose apartments and commercial premises in Almaty. It collects listings from public sources (Krisha.kz), uses data from 2GIS and HeadHunter.kz, calculates estimated scores and prepares reports with the help of artificial intelligence (Claude by Anthropic).</p>

<h2>3. Account</h2>
<ul>
  <li>You must provide accurate information when registering and keep your password secret. You are responsible for any actions taken under your account.</li>
  <li>The Service is intended for adults. Persons under 18 may use it only with the consent of their parents or legal guardians.</li>
  <li>You can delete your account at any time from the account menu.</li>
</ul>

<h2>4. Demo mode</h2>
<p>Without an account you can run one free search with limited results. To enforce this limit the Service records your IP address and a technical cookie identifier.</p>

<h2>5. Information only — no guarantees</h2>
<ul>
  <li>Scores, rent, profit and ROI estimates and AI reports are <strong>for information only</strong>. They may be inaccurate and are not an offer, investment, financial or legal advice.</li>
  <li>Listings belong to their authors and the sites that publish them. The Operator is not a party to any deal and does not verify listings. Always inspect the property and its documents before signing anything.</li>
</ul>

<h2>6. Acceptable use</h2>
<p>You must not: scrape the Service automatically or in bulk; try to bypass the demo limit or other restrictions; interfere with the Service or its security; share your account with others; use the Service for unlawful purposes.</p>

<h2>7. Intellectual property</h2>
<p>The design, code and texts of the Service belong to its right holder. Trademarks and content of third-party platforms belong to their owners.</p>

<h2>8. Liability</h2>
<p>The Service is provided “as is”. To the extent permitted by the law of the Republic of Kazakhstan, the Operator is not liable for interruptions, inaccuracies in third-party data or decisions you make based on the results.</p>

<h2>9. Suspension</h2>
<p>The Operator may restrict access to the Service if these Terms are breached.</p>

<h2>10. Changes and governing law</h2>
<p>The Operator may update these Terms; the current version is always published on this page with its date. These Terms are governed by the law of the Republic of Kazakhstan. Disputes are resolved through negotiation and, failing that, in the courts of the Republic of Kazakhstan.</p>

<h2>11. Contact</h2>
<p>Questions about these Terms: <a href="mailto:{email}">{email}</a>.</p>`,
    },

    privacy: {
      title: 'Privacy Policy',
      body: `
<h2>1. General</h2>
<p>This Policy explains how the operator of the Service, {operator} (the “Operator”), processes personal data of users of AI Location Scout (the “Service”). It is based on the Law of the Republic of Kazakhstan No. 94-V of 21 May 2013 “On Personal Data and Their Protection”. Contact for personal data questions: <a href="mailto:{email}">{email}</a>.</p>

<h2>2. What data we collect</h2>
<ul>
  <li><strong>When you register:</strong> full name, phone number, email address and password (we store only a hash of the password, never the password itself).</li>
  <li><strong>When you use the Service:</strong> search parameters (business type, destination, budget, area) and the places you save to favorites.</li>
  <li><strong>Technical data:</strong> IP address, a visitor identifier in a cookie and the time of demo searches — to enforce the demo limit.</li>
  <li><strong>In your browser (localStorage):</strong> chosen language, theme and whether you have closed the cookie notice. This data stays on your device.</li>
</ul>
<p>We do not collect payment details, ID or IIN numbers, or your device’s geolocation.</p>

<h2>3. Why we process it</h2>
<ul>
  <li>to create your account and let you sign in;</li>
  <li>to run searches and show results;</li>
  <li>to keep your favorites;</li>
  <li>to enforce the demo limit and protect the Service from abuse;</li>
  <li>to contact you about your account or the operation of the Service.</li>
</ul>
<p>We do not send advertising without your separate consent.</p>

<h2>4. Legal basis</h2>
<p>Your consent given at registration, and the need to provide the Service under the Terms of Use.</p>

<h2>5. Sharing with third parties</h2>
<p>We do not sell personal data. Your name, phone number and email are not passed to third parties. To perform a search, only the search parameters — not linked to you — are sent to:</p>
<ul>
  <li>2GIS — geocoding and data about the neighbourhood;</li>
  <li>Krisha.kz — listings;</li>
  <li>HeadHunter.kz — labour-market data;</li>
  <li>Anthropic (USA) — to write the AI report (data about locations only).</li>
</ul>
<p>Data is stored on the servers of the hosting provider used by the Operator, and may be disclosed to public authorities only where the law requires it.</p>

<h2>6. Cookies</h2>
<ul>
  <li><code>session_token</code> — keeps you signed in, HttpOnly, 7 days;</li>
  <li><code>demo_visitor_id</code> — demo limit, HttpOnly, 1 year.</li>
</ul>
<p>We do not use advertising or analytics cookies.</p>

<h2>7. How long we keep data</h2>
<p>Account data and favorites are kept until you delete your account or withdraw your consent, and are then deleted. The demo search log (IP address, cookie identifier, time) is kept for as long as needed to enforce the demo limit.</p>

<h2>8. Protection</h2>
<p>Passwords are stored only as hashes, the session cookie is not accessible to page scripts, and access to the database is restricted to the Operator.</p>

<h2>9. Your rights</h2>
<p>You have the right to know whether we process your data and to receive it; to have it corrected or completed; to have it blocked or deleted; to withdraw your consent; and to complain to the authorised body for personal data protection or to a court.</p>
<p>You can delete your account and data yourself from the account menu, or write to <a href="mailto:{email}">{email}</a>. We will respond within the time limits set by law.</p>

<h2>10. Children</h2>
<p>The Service is not intended for persons under 18 without the consent of their parents or legal guardians.</p>

<h2>11. Changes</h2>
<p>We may update this Policy. The current version is always published on this page with its date.</p>`,
    },

    consent: {
      title: 'Consent to the collection and processing of personal data',
      body: `
<p>By registering with AI Location Scout (the “Service”) and ticking the consent box, I, acting freely and in my own interest, in accordance with the Law of the Republic of Kazakhstan No. 94-V of 21 May 2013 “On Personal Data and Their Protection”, give the operator of the Service, {operator} (the “Operator”), my consent to collect and process my personal data on the following terms.</p>

<h2>1. Data</h2>
<p>Full name, phone number, email address, password hash, search parameters and saved favorites, IP address and cookie identifier.</p>

<h2>2. Purposes</h2>
<p>Creating and maintaining my account, running searches and showing results, keeping favorites, enforcing the demo limit and protecting the Service, and contacting me about the operation of the Service.</p>

<h2>3. Actions with the data</h2>
<p>Collection, recording, systematisation, storage, updating, use, depersonalisation, blocking, deletion and destruction.</p>

<h2>4. Third parties and cross-border transfer</h2>
<p>My name, phone number and email are not passed to third parties. Only search parameters that are not linked to me are sent to external services (2GIS, Krisha.kz, HeadHunter.kz, Anthropic), as described in the <a href="#/privacy">Privacy Policy</a>.</p>

<h2>5. Duration and withdrawal</h2>
<p>This consent is valid until I delete my account or withdraw it. I can withdraw it by deleting my account in the account menu or by writing to <a href="mailto:{email}">{email}</a>. Withdrawal does not affect processing carried out before it. Registration is not possible without this consent, but the demo mode remains available.</p>`,
    },
  },

  /* ───────────────────────────── РУССКИЙ ───────────────────────────── */
  ru: {
    terms: {
      title: 'Пользовательское соглашение',
      body: `
<h2>1. Общие положения</h2>
<p>Настоящее Соглашение регулирует использование веб-сервиса AI Location Scout (далее — «Сервис»), оператором которого является {operator} (далее — «Оператор»). Используя Сервис, в том числе в демо-режиме, вы принимаете условия Соглашения. Если вы с ними не согласны, не используйте Сервис.</p>

<h2>2. Что делает Сервис</h2>
<p>Сервис помогает подобрать квартиры и коммерческие помещения в Алматы: собирает объявления из открытых источников (Krisha.kz), использует данные 2GIS и HeadHunter.kz, рассчитывает оценочные баллы и готовит отчёты с помощью искусственного интеллекта (Claude, Anthropic).</p>

<h2>3. Аккаунт</h2>
<ul>
  <li>При регистрации вы указываете достоверные данные и храните пароль в тайне. Вы отвечаете за действия, совершённые в вашем аккаунте.</li>
  <li>Сервис предназначен для совершеннолетних. Лица младше 18 лет могут пользоваться им только с согласия родителей или законных представителей.</li>
  <li>Вы можете удалить аккаунт в любой момент в меню аккаунта.</li>
</ul>

<h2>4. Демо-режим</h2>
<p>Без регистрации доступен один бесплатный поиск с ограниченными результатами. Для соблюдения лимита Сервис учитывает ваш IP-адрес и технический идентификатор в cookie.</p>

<h2>5. Информационный характер данных</h2>
<ul>
  <li>Баллы, оценки аренды, прибыли и ROI, а также AI-отчёты носят <strong>исключительно информационный характер</strong>, могут содержать неточности и не являются офертой, инвестиционной, финансовой или юридической рекомендацией.</li>
  <li>Объявления принадлежат их авторам и площадкам, где они опубликованы. Оператор не является стороной сделок и не проверяет объявления. Перед сделкой обязательно осмотрите объект и проверьте документы.</li>
</ul>

<h2>6. Допустимое использование</h2>
<p>Запрещается: автоматически или массово собирать данные из Сервиса; обходить ограничения демо-режима и другие ограничения; вмешиваться в работу и защиту Сервиса; передавать доступ к аккаунту третьим лицам; использовать Сервис в незаконных целях.</p>

<h2>7. Интеллектуальная собственность</h2>
<p>Дизайн, программный код и тексты Сервиса принадлежат его правообладателю. Товарные знаки и материалы сторонних площадок принадлежат их владельцам.</p>

<h2>8. Ответственность</h2>
<p>Сервис предоставляется «как есть». В пределах, допускаемых законодательством Республики Казахстан, Оператор не несёт ответственности за перерывы в работе, неточности сторонних данных и решения, принятые вами на основе результатов.</p>

<h2>9. Ограничение доступа</h2>
<p>Оператор вправе ограничить доступ к Сервису при нарушении настоящего Соглашения.</p>

<h2>10. Изменения и применимое право</h2>
<p>Оператор может изменять Соглашение; актуальная редакция с датой всегда опубликована на этой странице. К Соглашению применяется законодательство Республики Казахстан. Споры решаются путём переговоров, а при недостижении согласия — в судах Республики Казахстан.</p>

<h2>11. Контакты</h2>
<p>Вопросы по Соглашению: <a href="mailto:{email}">{email}</a>.</p>`,
    },

    privacy: {
      title: 'Политика конфиденциальности',
      body: `
<h2>1. Общие положения</h2>
<p>Политика описывает, как оператор Сервиса — {operator} (далее — «Оператор») — обрабатывает персональные данные пользователей сервиса AI Location Scout (далее — «Сервис»). Политика разработана в соответствии с Законом Республики Казахстан от 21 мая 2013 года № 94-V «О персональных данных и их защите». Контакт по вопросам персональных данных: <a href="mailto:{email}">{email}</a>.</p>

<h2>2. Какие данные мы собираем</h2>
<ul>
  <li><strong>При регистрации:</strong> имя и фамилия, номер телефона, адрес электронной почты и пароль (храним только его хеш, сам пароль не сохраняется).</li>
  <li><strong>При использовании Сервиса:</strong> параметры поиска (тип бизнеса, ориентир, бюджет, площадь) и места, сохранённые в избранное.</li>
  <li><strong>Технические данные:</strong> IP-адрес, идентификатор посетителя в cookie и время демо-поисков — для соблюдения лимита демо-режима.</li>
  <li><strong>В вашем браузере (localStorage):</strong> выбранный язык, тема и отметка о закрытии уведомления о cookie. Эти данные остаются на вашем устройстве.</li>
</ul>
<p>Мы не собираем платёжные данные, номера удостоверения личности или ИИН, а также геолокацию устройства.</p>

<h2>3. Цели обработки</h2>
<ul>
  <li>создание аккаунта и вход в него;</li>
  <li>выполнение поиска и показ результатов;</li>
  <li>хранение избранного;</li>
  <li>соблюдение лимита демо-режима и защита Сервиса от злоупотреблений;</li>
  <li>связь с вами по вопросам аккаунта и работы Сервиса.</li>
</ul>
<p>Мы не направляем рекламу без вашего отдельного согласия.</p>

<h2>4. Правовые основания</h2>
<p>Ваше согласие, данное при регистрации, и необходимость оказания услуг по Пользовательскому соглашению.</p>

<h2>5. Передача третьим лицам</h2>
<p>Мы не продаём персональные данные. Ваши имя, телефон и почта третьим лицам не передаются. Для выполнения поиска в сторонние сервисы отправляются только параметры поиска без привязки к вашей личности:</p>
<ul>
  <li>2GIS — геокодирование и данные о районе;</li>
  <li>Krisha.kz — объявления;</li>
  <li>HeadHunter.kz — данные рынка труда;</li>
  <li>Anthropic (США) — подготовка AI-отчёта (только данные о локациях).</li>
</ul>
<p>Данные хранятся на серверах хостинг-провайдера, которым пользуется Оператор, и могут быть раскрыты государственным органам только в случаях, предусмотренных законом.</p>

<h2>6. Cookie</h2>
<ul>
  <li><code>session_token</code> — сохраняет вход в аккаунт, HttpOnly, 7 дней;</li>
  <li><code>demo_visitor_id</code> — лимит демо-режима, HttpOnly, 1 год.</li>
</ul>
<p>Рекламные и аналитические cookie мы не используем.</p>

<h2>7. Сроки хранения</h2>
<p>Данные аккаунта и избранное хранятся до удаления аккаунта или отзыва согласия, после чего удаляются. Журнал демо-поисков (IP-адрес, идентификатор cookie, время) хранится в течение срока, необходимого для соблюдения лимита демо-режима.</p>

<h2>8. Защита данных</h2>
<p>Пароли хранятся только в виде хеша, cookie сессии недоступна скриптам страницы, доступ к базе данных есть только у Оператора.</p>

<h2>9. Ваши права</h2>
<p>Вы вправе знать, обрабатываются ли ваши данные, и получать их; требовать их изменения и дополнения; требовать их блокирования или уничтожения; отозвать согласие; обжаловать действия Оператора в уполномоченный орган по защите персональных данных или в суд.</p>
<p>Удалить аккаунт и данные можно самостоятельно в меню аккаунта или написав на <a href="mailto:{email}">{email}</a>. Мы ответим в сроки, установленные законодательством.</p>

<h2>10. Дети</h2>
<p>Сервис не предназначен для лиц младше 18 лет без согласия родителей или законных представителей.</p>

<h2>11. Изменения</h2>
<p>Мы можем обновлять Политику. Актуальная редакция с датой всегда опубликована на этой странице.</p>`,
    },

    consent: {
      title: 'Согласие на сбор и обработку персональных данных',
      body: `
<p>Регистрируясь в сервисе AI Location Scout (далее — «Сервис») и отмечая соответствующий пункт, я, действуя свободно, своей волей и в своём интересе, в соответствии с Законом Республики Казахстан от 21 мая 2013 года № 94-V «О персональных данных и их защите» даю оператору Сервиса — {operator} (далее — «Оператор») — согласие на сбор и обработку моих персональных данных на следующих условиях.</p>

<h2>1. Перечень данных</h2>
<p>Имя и фамилия, номер телефона, адрес электронной почты, хеш пароля, параметры поиска и избранное, IP-адрес и идентификатор cookie.</p>

<h2>2. Цели</h2>
<p>Создание и обслуживание аккаунта, выполнение поиска и показ результатов, хранение избранного, соблюдение лимита демо-режима и защита Сервиса, связь со мной по вопросам работы Сервиса.</p>

<h2>3. Действия с данными</h2>
<p>Сбор, запись, систематизация, хранение, уточнение, использование, обезличивание, блокирование, удаление и уничтожение.</p>

<h2>4. Третьи лица и трансграничная передача</h2>
<p>Мои имя, телефон и почта третьим лицам не передаются. Во внешние сервисы (2GIS, Krisha.kz, HeadHunter.kz, Anthropic) отправляются только параметры поиска без привязки к моей личности, как описано в <a href="#/privacy">Политике конфиденциальности</a>.</p>

<h2>5. Срок действия и отзыв</h2>
<p>Согласие действует до удаления аккаунта или его отзыва. Отозвать согласие можно, удалив аккаунт в меню аккаунта или написав на <a href="mailto:{email}">{email}</a>. Отзыв не влияет на законность обработки, проведённой до него. Без этого согласия регистрация невозможна, но демо-режим остаётся доступен.</p>`,
    },
  },

  /* ───────────────────────────── ҚАЗАҚША ───────────────────────────── */
  kk: {
    terms: {
      title: 'Пайдаланушы келісімі',
      body: `
<h2>1. Жалпы ережелер</h2>
<p>Осы Келісім AI Location Scout веб-сервисін (бұдан әрі — «Сервис») пайдалануды реттейді, Сервистің операторы — {operator} (бұдан әрі — «Оператор»). Сервисті, соның ішінде демо режимін пайдалана отырып, сіз Келісім талаптарын қабылдайсыз. Егер олармен келіспесеңіз, Сервисті пайдаланбаңыз.</p>

<h2>2. Сервис не істейді</h2>
<p>Сервис Алматыдағы пәтерлер мен коммерциялық үй-жайларды таңдауға көмектеседі: ашық дереккөздерден (Krisha.kz) хабарландыруларды жинайды, 2GIS және HeadHunter.kz деректерін пайдаланады, бағалау баллдарын есептейді және жасанды интеллект (Claude, Anthropic) көмегімен есептер дайындайды.</p>

<h2>3. Аккаунт</h2>
<ul>
  <li>Тіркелу кезінде шынайы деректерді көрсетесіз және құпиясөзді құпия сақтайсыз. Аккаунтыңызда жасалған әрекеттерге өзіңіз жауаптысыз.</li>
  <li>Сервис кәмелетке толған тұлғаларға арналған. 18 жасқа толмаған тұлғалар оны тек ата-анасының немесе заңды өкілдерінің келісімімен пайдалана алады.</li>
  <li>Аккаунтты кез келген уақытта аккаунт мәзірінде жоюға болады.</li>
</ul>

<h2>4. Демо режимі</h2>
<p>Тіркелусіз нәтижелері шектеулі бір тегін іздеу қолжетімді. Лимитті сақтау үшін Сервис IP мекенжайыңызды және cookie ішіндегі техникалық идентификаторды есепке алады.</p>

<h2>5. Деректердің ақпараттық сипаты</h2>
<ul>
  <li>Баллдар, жалдау, пайда және ROI бағалаулары, сондай-ақ AI есептері <strong>тек ақпараттық сипатта</strong> болады, қателіктер болуы мүмкін және оферта, инвестициялық, қаржылық немесе заңгерлік кеңес болып табылмайды.</li>
  <li>Хабарландырулар олардың авторлары мен жарияланған алаңдарға тиесілі. Оператор мәмілелердің тарапы емес және хабарландыруларды тексермейді. Мәміле алдында нысанды міндетті түрде қарап, құжаттарды тексеріңіз.</li>
</ul>

<h2>6. Рұқсат етілген пайдалану</h2>
<p>Тыйым салынады: Сервистен деректерді автоматты немесе жаппай жинау; демо режимінің және басқа шектеулерді айналып өту; Сервистің жұмысына және қорғанысына араласу; аккаунтқа кіруді үшінші тұлғаларға беру; Сервисті заңсыз мақсатта пайдалану.</p>

<h2>7. Зияткерлік меншік</h2>
<p>Сервистің дизайны, бағдарламалық коды және мәтіндері оның құқық иесіне тиесілі. Үшінші тарап алаңдарының тауар белгілері мен материалдары олардың иелеріне тиесілі.</p>

<h2>8. Жауапкершілік</h2>
<p>Сервис «бар күйінде» ұсынылады. Қазақстан Республикасының заңнамасы рұқсат ететін шекте Оператор жұмыстағы үзілістерге, үшінші тарап деректеріндегі қателіктерге және нәтижелер негізінде сіз қабылдаған шешімдерге жауап бермейді.</p>

<h2>9. Қолжетімділікті шектеу</h2>
<p>Осы Келісім бұзылған жағдайда Оператор Сервиске қолжетімділікті шектеуге құқылы.</p>

<h2>10. Өзгерістер және қолданылатын құқық</h2>
<p>Оператор Келісімді өзгерте алады; күні көрсетілген өзекті нұсқасы әрқашан осы бетте жарияланады. Келісімге Қазақстан Республикасының заңнамасы қолданылады. Даулар келіссөздер арқылы, ал келісімге қол жеткізілмесе — Қазақстан Республикасының соттарында шешіледі.</p>

<h2>11. Байланыс</h2>
<p>Келісім бойынша сұрақтар: <a href="mailto:{email}">{email}</a>.</p>`,
    },

    privacy: {
      title: 'Құпиялылық саясаты',
      body: `
<h2>1. Жалпы ережелер</h2>
<p>Бұл Саясат Сервис операторы — {operator} (бұдан әрі — «Оператор») — AI Location Scout сервисі (бұдан әрі — «Сервис») пайдаланушыларының дербес деректерін қалай өңдейтінін сипаттайды. Саясат Қазақстан Республикасының 2013 жылғы 21 мамырдағы № 94-V «Дербес деректер және оларды қорғау туралы» Заңына сәйкес әзірленген. Дербес деректер бойынша байланыс: <a href="mailto:{email}">{email}</a>.</p>

<h2>2. Қандай деректерді жинаймыз</h2>
<ul>
  <li><strong>Тіркелу кезінде:</strong> аты-жөні, телефон нөмірі, электрондық пошта мекенжайы және құпиясөз (тек оның хешін сақтаймыз, құпиясөздің өзі сақталмайды).</li>
  <li><strong>Сервисті пайдалану кезінде:</strong> іздеу параметрлері (бизнес түрі, бағдар, бюджет, аудан) және таңдаулыларға сақталған орындар.</li>
  <li><strong>Техникалық деректер:</strong> IP мекенжайы, cookie ішіндегі келуші идентификаторы және демо-іздеу уақыты — демо режимінің лимитін сақтау үшін.</li>
  <li><strong>Браузеріңізде (localStorage):</strong> таңдалған тіл, тема және cookie хабарламасының жабылғаны туралы белгі. Бұл деректер құрылғыңызда қалады.</li>
</ul>
<p>Біз төлем деректерін, жеке куәлік нөмірін немесе ЖСН-ді, сондай-ақ құрылғының геолокациясын жинамаймыз.</p>

<h2>3. Өңдеу мақсаттары</h2>
<ul>
  <li>аккаунт ашу және оған кіру;</li>
  <li>іздеу жүргізу және нәтижелерді көрсету;</li>
  <li>таңдаулыларды сақтау;</li>
  <li>демо режимінің лимитін сақтау және Сервисті теріс пайдаланудан қорғау;</li>
  <li>аккаунт пен Сервис жұмысы бойынша сізбен байланысу.</li>
</ul>
<p>Жеке келісіміңізсіз жарнама жібермейміз.</p>

<h2>4. Құқықтық негіздер</h2>
<p>Тіркелу кезінде берілген келісіміңіз және Пайдаланушы келісімі бойынша қызмет көрсету қажеттілігі.</p>

<h2>5. Үшінші тұлғаларға беру</h2>
<p>Біз дербес деректерді сатпаймыз. Атыңыз, телефоныңыз және поштаңыз үшінші тұлғаларға берілмейді. Іздеу үшін сыртқы сервистерге тек жеке басыңызбен байланыстырылмаған іздеу параметрлері жіберіледі:</p>
<ul>
  <li>2GIS — геокодтау және аудан туралы деректер;</li>
  <li>Krisha.kz — хабарландырулар;</li>
  <li>HeadHunter.kz — еңбек нарығы деректері;</li>
  <li>Anthropic (АҚШ) — AI есебін дайындау (тек орындар туралы деректер).</li>
</ul>
<p>Деректер Оператор пайдаланатын хостинг-провайдердің серверлерінде сақталады және тек заңда көзделген жағдайларда мемлекеттік органдарға ашылуы мүмкін.</p>

<h2>6. Cookie</h2>
<ul>
  <li><code>session_token</code> — аккаунтқа кіруді сақтайды, HttpOnly, 7 күн;</li>
  <li><code>demo_visitor_id</code> — демо режимінің лимиті, HttpOnly, 1 жыл.</li>
</ul>
<p>Жарнамалық және аналитикалық cookie файлдарын пайдаланбаймыз.</p>

<h2>7. Сақтау мерзімі</h2>
<p>Аккаунт деректері мен таңдаулылар аккаунт жойылғанға немесе келісім кері қайтарылғанға дейін сақталады, содан кейін жойылады. Демо-іздеу журналы (IP мекенжайы, cookie идентификаторы, уақыт) демо режимінің лимитін сақтауға қажетті мерзім ішінде сақталады.</p>

<h2>8. Деректерді қорғау</h2>
<p>Құпиясөздер тек хеш түрінде сақталады, сессия cookie файлы бет скрипттеріне қолжетімсіз, дерекқорға тек Оператордың қолжетімділігі бар.</p>

<h2>9. Сіздің құқықтарыңыз</h2>
<p>Сіз деректеріңіздің өңделетінін білуге және оларды алуға; оларды өзгертуді және толықтыруды талап етуге; оларды бұғаттауды немесе жоюды талап етуге; келісіміңізді кері қайтарып алуға; Оператордың әрекеттеріне дербес деректерді қорғау жөніндегі уәкілетті органға немесе сотқа шағымдануға құқылысыз.</p>
<p>Аккаунт пен деректерді аккаунт мәзірінде өзіңіз жоя аласыз немесе <a href="mailto:{email}">{email}</a> мекенжайына жаза аласыз. Заңнамада белгіленген мерзімде жауап береміз.</p>

<h2>10. Балалар</h2>
<p>Сервис ата-анасының немесе заңды өкілдерінің келісімінсіз 18 жасқа толмаған тұлғаларға арналмаған.</p>

<h2>11. Өзгерістер</h2>
<p>Біз Саясатты жаңарта аламыз. Күні көрсетілген өзекті нұсқасы әрқашан осы бетте жарияланады.</p>`,
    },

    consent: {
      title: 'Дербес деректерді жинауға және өңдеуге келісім',
      body: `
<p>AI Location Scout сервисінде (бұдан әрі — «Сервис») тіркеліп, тиісті тармақты белгілей отырып, мен еркін, өз еркіммен және өз мүддем үшін Қазақстан Республикасының 2013 жылғы 21 мамырдағы № 94-V «Дербес деректер және оларды қорғау туралы» Заңына сәйкес Сервис операторына — {operator} (бұдан әрі — «Оператор») — менің дербес деректерімді төмендегі шарттармен жинауға және өңдеуге келісім беремін.</p>

<h2>1. Деректер тізбесі</h2>
<p>Аты-жөні, телефон нөмірі, электрондық пошта мекенжайы, құпиясөз хеші, іздеу параметрлері мен таңдаулылар, IP мекенжайы және cookie идентификаторы.</p>

<h2>2. Мақсаттар</h2>
<p>Аккаунт ашу және оған қызмет көрсету, іздеу жүргізу және нәтижелерді көрсету, таңдаулыларды сақтау, демо режимінің лимитін сақтау және Сервисті қорғау, Сервис жұмысы бойынша менімен байланысу.</p>

<h2>3. Деректермен жасалатын әрекеттер</h2>
<p>Жинау, жазу, жүйелеу, сақтау, нақтылау, пайдалану, иесіздендіру, бұғаттау, жою және құрту.</p>

<h2>4. Үшінші тұлғалар және трансшекаралық беру</h2>
<p>Менің атым, телефоным және поштам үшінші тұлғаларға берілмейді. Сыртқы сервистерге (2GIS, Krisha.kz, HeadHunter.kz, Anthropic) <a href="#/privacy">Құпиялылық саясатында</a> сипатталғандай, тек жеке басыммен байланыстырылмаған іздеу параметрлері жіберіледі.</p>

<h2>5. Қолданылу мерзімі және кері қайтару</h2>
<p>Келісім аккаунт жойылғанға немесе кері қайтарылғанға дейін әрекет етеді. Келісімді аккаунт мәзірінде аккаунтты жою арқылы немесе <a href="mailto:{email}">{email}</a> мекенжайына жазу арқылы кері қайтаруға болады. Кері қайтару одан бұрын жүргізілген өңдеудің заңдылығына әсер етпейді. Бұл келісімсіз тіркелу мүмкін емес, бірақ демо режимі қолжетімді болып қалады.</p>`,
    },
  },
};

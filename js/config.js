// Настройки сайта. Всё, что может понадобиться поменять без правки кода, — здесь.

window.WEDDING_CONFIG = {
  // Куда отправляются ответы анкеты.
  // URL веб-приложения Google Apps Script: Deploy → New deployment → Web app,
  // «Who has access» — Anyone. Скрипт — в google-apps-script/Code.gs,
  // пошаговая настройка — в README.md.
  //
  // Пока пусто, анкета работает в «ручном» режиме: после отправки гость получает
  // готовый текст ответа и может переслать его организатору в Telegram или WhatsApp.
  rsvpEndpoint: 'https://script.google.com/macros/s/AKfycbyHitWlSV26uUoutEsHkwgf1Z5NmD4Wbmx1kxFRClDEKJzf_Gp_ZwmCCP8Pzqj0KxRE/exec',

  // Фото пары для первого экрана (лучше портретное).
  // Положите файл по этому пути — он подхватится автоматически.
  // Пока файла нет, показывается заглушка с монограммой.
  // Чтобы не проверять файл вообще, поставьте null.
  couplePhoto: 'assets/images/couple.jpg',

  // Организатор: телефон в международном формате (без пробелов и плюса — для WhatsApp,
  // с плюсом — для звонка) и юзернейм Telegram без @.
  // Если юзернейм пустой, кнопка «Написать в Telegram» открывает чат по номеру телефона.
  organizerPhone: '+79538273613',
  organizerTelegram: '',

  // Ссылка-приглашение в мессенджер MAX (профиль → «Поделиться» → копировать ссылку).
  // Если пусто, кнопка «Написать в MAX» на странице скрывается.
  organizerMax: 'https://max.ru/u/f9LHodD0cOLVgIiK4Kyc_b2fkSz1cQJRf6y7qXQo2tD1pL0sdgp4hn05dDE',

  // Абсолютный адрес сайта — подставляется в сообщения и ссылки «поделиться».
  siteUrl: 'https://evgeniymea.github.io/weddingInvitation/'
};

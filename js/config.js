// Настройки сайта. Всё, что может понадобиться поменять без правки кода, — здесь.

window.WEDDING_CONFIG = {
  // Куда отправляются ответы анкеты.
  // URL веб-приложения Google Apps Script: Deploy → New deployment → Web app,
  // «Who has access» — Anyone. Скрипт — в google-apps-script/Code.gs,
  // пошаговая настройка — в README.md.
  //
  // Пока пусто, анкета работает в «ручном» режиме: после отправки гость получает
  // готовый текст ответа и может переслать его организатору в Telegram или WhatsApp.
  rsvpEndpoint: 'https://script.google.com/macros/s/AKfycbxnAY0BG4-dQWQ_WwbnDBF1xjKVolEYCsyPHQoByCWTZy70vIsEhPjIlMGkJPN9DT3yyw/exec',

  // Фото пары для первого экрана (лучше портретное).
  // Положите файл по этому пути — он подхватится автоматически.
  // Пока файла нет, показывается заглушка с монограммой.
  // Чтобы не проверять файл вообще, поставьте null.
  couplePhoto: 'assets/images/couple.jpg',

  // Организатор: телефон в международном формате (без пробелов и плюса — для WhatsApp,
  // с плюсом — для звонка) и юзернейм Telegram без @.
  // Если юзернейм пустой, кнопка «Написать организатору» открывает чат по номеру телефона.
  organizerPhone: '+79538273613',
  organizerTelegram: '',

  // Абсолютный адрес сайта — подставляется в сообщения и ссылки «поделиться».
  siteUrl: 'https://evgeniymea.github.io/weddingInvitation/'
};

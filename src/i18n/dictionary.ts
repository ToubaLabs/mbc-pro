/**
 * Forme commune à tous les dictionnaires de traduction (un par langue, dans ./dictionaries).
 * Seule l'interface et les parcours clés sont couverts ici : navigation, réservation,
 * devis, événements, FAQ, flotte, tarifs, contact, services, À propos et Journal.
 * Les pages légales restent en français.
 */
type ServiceCardCopy = { title: string; text: string; price: string; cta: string };
type ServiceDetailCopy = { title: string; text: string };

/** Espace Pro (connexion, Mes réservations, confirmation). Les {jetons} sont remplacés à l'affichage. */
export type ProCopy = {
  close: string;
  panelTitle: string;
  panelIntro: string;
  accountType: string;
  typePro: string;
  typePrivate: string;
  privateText: string;
  privateCta: string;
  email: string;
  password: string;
  signIn: string;
  signingIn: string;
  forgot: string;
  openAccount: string;
  invoiceNote: string; // {phone}
  errFields: string;
  errEmailFirst: string;
  errGeneric: string;
  errBadLogin: string;
  errTooMany: string;
  errLinkInvalid: string;
  codeTitle: string;
  codeIntro: string; // {email}
  codeLabel: string;
  codeSubmit: string;
  codeSubmitting: string;
  codeResend: string;
  codeResent: string;
  codeChange: string;
  errCodeFormat: string;
  errBadCode: string;
  errCodeExpired: string;
  forgotSent: string;
  resetHeading: string;
  newPassword: string;
  confirmPassword: string;
  minChars: string; // {n}
  errMismatch: string;
  save: string;
  saving: string;
  resetDone: string;
  pageKicker: string;
  pageTitle: string;
  pageResetTitle: string;
  pageIntro: string;
  banner: { before: string; after: string; cta: string }; // « {before} <société> {after} »
  menu: { reservations: string; book: string; signOut: string };
  myTitle: string;
  myIntro: string; // {company}
  myLoginPrompt: string;
  bookRide: string;
  sent: string; // {ref}
  tabsAria: string;
  upcoming: string;
  past: string;
  loading: string;
  loadError: string;
  emptyUpcoming: string;
  emptyPast: string;
  emptyText: string;
  status: { en_attente: string; confirmee: string; terminee: string; annulee: string };
  bookedBy: string; // {ref} {name}
  driverShort: string; // {name}
  again: string;
  modify: string;
  detailTitle: string; // {ref}
  trip: string;
  date: string;
  passengers: string;
  passengersValue: string; // {n} {bags}
  vehicle: string;
  price: string;
  priceValue: string; // {price}
  bookedByLabel: string;
  driver: string;
  driverPending: string;
  voucher: string;
  bookReturn: string;
  cancelBefore: string;
  cancelAfter: string;
  confirmStep: string;
  incompleteTitle: string;
  incompleteText: string;
  incompleteCta: string;
  quoteTitle: string;
  quoteText: string;
  quoteCta: string;
  confirmModify: string;
  confirmBook: string;
  sending: string;
  modifyTitle: string; // {ref}
  confirmTitle: string;
  confirmIntro: string; // {company}
  recap: string;
  payment: string;
  paymentValue: string;
  vehicleTotal: string; // {price}
  callWithPhone: string; // {phone}
  call: string;
  confirmNote: string; // {email} {phone}
  steps: [string, string, string];
  asideTitle: string;
  asideText: string; // {email} {phone}
  asideCaption: string;
  sendError: string;
  clientHeading: string;
  clientFirstName: string;
  clientLastName: string;
  clientPhone: string;
  clientPhoneHint: string;
  flightLabel: string;
  flightPlaceholder: string;
  notesLabel: string;
  notesPlaceholder: string;
  errClientName: string;
  errClientPhone: string;
  clientRecap: string;
  flightRecap: string;
  notesRecap: string;
  serviceLabel: string;
  serviceTransfer: string;
  serviceHourly: string;
  serviceRow: string;
  hoursLabel: string;
  hoursMin: string; // {min}
  endLabel: string;
  hourlyRecap: string; // {hours}
  daysRecap: string; // {days} (anciennes courses)
  otherTitle: string;
  otherHint: string;
  otherLabel: string;
  otherPlaceholder: string;
  otherError: string;
  otherRecap: string; // {vehicle}
  otherQuote: string;
  step1Subtitle: string;
};

export type Dictionary = {
  about: {
    title: string;
    description: string;
    heroTitle: string;
    heroText: string;
    teamAlt: string;
    commitmentsHeading: string;
    commitments: ServiceDetailCopy[];
  };
  events: {
    title: string;
    description: string;
    heroLines: [string, string];
    heroText: string;
    quoteCta: string;
    callCta: string;
    responseTime: string;
    types: [ServiceDetailCopy, ServiceDetailCopy, ServiceDetailCopy, ServiceDetailCopy];
    stepsHeading: string;
    steps: ServiceDetailCopy[];
  };
  faqPage: {
    title: string;
    description: string;
    categoriesAria: string;
    categories: [string, string, string, string];
    reservation: { q: string; a: string }[];
    cancellation: { q: string; a: string };
  };
  services: {
    title: string;
    description: string;
    heroTitle: string;
    heroText: string;
    imageChanges: string;
    cards: [ServiceCardCopy, ServiceCardCopy, ServiceCardCopy];
    transfers: {
      title: string;
      description: string;
      heroTitle: string;
      heroText: string;
      pricesCta: string;
      callPrefix: string;
      includedHeading: string;
      benefits: ServiceDetailCopy[];
      tripsHeading: string;
      trips: [string, string, string, string];
      startingFrom: string;
      faqHeading: string;
      faq: { q: string; a: string }[];
    };
    hire: {
      title: string;
      description: string;
      heroTitle: string;
      heroText: string;
      pricesCta: string;
      ideasHeading: string;
      ideas: ServiceDetailCopy[];
    };
  };
  nav: { home: string; services: string; fleet: string; pricing: string; contact: string; quote: string };
  footer: {
    tagline: string;
    servicesHeading: string;
    transfers: string;
    events: string;
    rental: string;
    companyHeading: string;
    fleet: string;
    pricing: string;
    journal: string;
    faq: string;
    about: string;
    contactHeading: string;
    legalNotice: string;
    cgv: string;
    privacy: string;
  };
  common: { continue: string; call: string; openWhatsapp: string; passengers: string; bags: string; ttc: string; trip: string; availability: string; languagesSpoken: string };
  accessibility: { mainNavigation: string; openMenu: string; menu: string; closeMenu: string; decrease: string; increase: string; step: string; terminal: string; nextPhoto: string; showPhoto: string; photoOf: string; videos: string; pause: string; play: string };
  whatsappFab: { label: string; ariaLabel: string };
  cookie: { title: string; text: string; accept: string; refuse: string; ariaLabel: string };
  languageSwitcher: { ariaLabel: string };
  /** Espace Pro (v1.3) : seul le bouton d'en-tête est traduit, les pages Pro sont en français. */
  account: { signIn: string };
  pro: ProCopy;
  /** Titre/description par défaut (balise <title>, meta description, Open Graph). */
  meta: { title: string; description: string; ogDescription: string };
  home: {
    heroKicker: string;
    heroTitleLine1: string;
    heroTitleLine2: string;
    heroSubtitle: string;
    popularRoutesKicker: string;
    popularRoutesTitle: string;
    popularRoutes: [{ from: string; to: string; duration: string }, { from: string; to: string; duration: string }, { from: string; to: string; duration: string }, { from: string; to: string; duration: string }];
    videoCaptions: [string, string, string, string];
    vehiclesKicker: string;
    vehiclesTitle: string;
    seeFleet: string;
    prestigeVehicle: string;
    videoKicker: string;
    videoTitle: string;
    stepsKicker: string;
    stepsTitle: string;
    steps: { title: string; desc: string }[];
    commitmentsKicker: string;
    commitmentsTitle: string;
    commitments: { title: string; desc: string }[];
    faqKicker: string;
    faqTitle: string;
    faqSubtitlePrefix: string;
    faqSubtitleCallPrefix: string;
    faqSubtitleAvailability: string;
    journalKicker: string;
    journalTitle: string;
  };
  press: { kicker: string; title: string; readArticles: string };
  partners: { kicker: string; title: string };
  journal: {
    title: string;
    description: string;
    featured: string;
    readArticle: string;
    pressHeading: string;
    pressDescription: string;
    readTimeSuffix: string;
    imageFallback: string;
    imageChanges: string;
    ctaTitle: string;
    ctaButton: string;
    readMore: string;
    newTab: string;
  };
  reviews: {
    kicker: string;
    title: string;
    unverified: string;
    empty: string;
    loading: string;
    loadError: string;
    retry: string;
    more: string;
    formTitle: string;
    name: string;
    rating: string;
    ratingOption: string;
    message: string;
    consent: string;
    submit: string;
    sending: string;
    success: string;
    sendError: string;
    rateLimit: string;
  };
  tripForm: {
    fromLabel: string;
    fromPlaceholder: string;
    toLabel: string;
    toPlaceholder: string;
    frequentDestinationsAria: string;
    dateTimeLabel: string;
    chooseDateTime: string;
    fromError: string;
    toError: string;
    dateError: string;
    dateTooSoonError: string;
    dateTooLateError: string;
    sameAddressError: string;
    submitBar: string;
    submitPage: string;
  };
  dateTimePicker: {
    months: string[];
    days: string[];
    selectionLabel: string;
    bookingLimit: string;
    at: string;
    chooseDate: string;
    pickupTime: string;
    chooseDayFirst: string;
    prevMonth: string;
    nextMonth: string;
    confirm: string;
    cancel: string;
    dialogAriaLabel: string;
  };
  addressField: { useMyLocation: string; geoUnavailable: string; geoError: string; attribution: string };
  niceTerminals: string[];
  step1: { title: string; subtitle: string; goodToKnow: string; bullets: string[]; preferWriting: string; writeOnWhatsapp: string };
  step2: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyText: string;
    indicateTrip: string;
    yourTrip: string;
    departure: string;
    arrival: string;
    date: string;
    vehicle: string;
    totalTtc: string;
    priceOnRequest: string;
    requestQuote: string;
    continueBtn: string;
    cancelNotice: string;
    extraVehicleNotice: string;
    modalTitle: string;
    modalHeadingPrefix: string;
    modalTextPrefix: string;
    modalTextMiddle: string;
    modalTextSuffix: string;
    chooseBiggerPrefix: string;
    noBiggerVehicle: string;
    addExtraVehicle: string;
  };
  vehicleOption: { tooSmall: string; passengersWord: string; bagsWord: string };
  vehicleTile: { reserve: string; passengers: string; bags: string; onboard: string };
  tripSummary: { modify: string; passengersWord: string; bagsWord: string };
  step3: {
    title: string;
    subtitle: string;
    messagePreview: string;
    openWhatsapp: string;
    call: string;
    sendHint: string;
    steps: string[];
    onComputer: string;
    qrCaption: string;
    responseTime: string;
    flightLabel: string;
    flightPlaceholder: string;
  };
  devis: {
    title: string;
    subtitle: string;
    eventTypeLabel: string;
    types: { grandPrix: string; yachtShow: string; gala: string; wedding: string; other: string };
    dateLabel: string;
    hoursLabel: string;
    hoursPlaceholder: string;
    placeLabel: string;
    placePlaceholder: string;
    dateError: string;
    placeError: string;
    guestsVehiclesLabel: string;
    guests: string;
    sedans: string;
    vans: string;
    vehicleWanted: string;
    noPreference: string;
    passengers: string;
    bags: string;
    notes: string;
    notesPlaceholder: string;
    submit: string;
    alwaysIncludedTitle: string;
    included: string[];
    immediateResponse: string;
  };
  fleet: {
    filtersBtn: string;
    filtersHeading: string;
    clear: string;
    categoryLegend: string;
    categories: { Berlines: string; Vans: string; SUV: string; Électriques: string };
    passengersLegend: string;
    groups: string[];
    sortLabel: string;
    sortAsc: string;
    sortDesc: string;
    resultsCountSuffix: string;
    noResultsForFilters: string;
    emptyTitle: string;
    emptyText: string;
    clearFilters: string;
    askWhatsapp: string;
    pageTitle: string;
    pageDescription: string;
  };
  vehiclePage: {
    breadcrumbFleet: string;
    specsHeading: string;
    specPassengers: string;
    specBagsSuffix: string;
    specEngine: string;
    specInterior: string;
    specOnboard: string;
    specComfort: string;
    comfortValue: string;
    idealForHeading: string;
    tariffsHeading: string;
    hourlyLabel: string;
    reserveHeading: string;
    reserveText: string;
    startingFrom: string;
    chooseMyTrip: string;
    tollsNotice: string;
    similarVehicles: string;
  };
  pricing: {
    routeLabels: [string, string, string, string, string, string, string, string, string, string, string, string, string, string];
    extras: string[];
    faq: { q: string; a: string }[];
    pageTitle: string;
    pageDescription: string;
    frequentTripsHeading: string;
    onRequest: string;
    hourlyRow: string;
    goodToKnowHeading: string;
  };
  contact: {
    pageTitle: string;
    phoneLabel: string;
    whatsappLabel: string;
    emailLabel: string;
    addressLabel: string;
    whatsappNote: string;
    emailNote: string;
    appointmentNote: string;
    fastestHeading: string;
    fastestText: string;
    onComputerCaption: string;
    openWhatsapp: string;
    call: string;
    formHeading: string;
    formSubtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    emailFieldLabel: string;
    emailPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    nameError: string;
    emailError: string;
    messageError: string;
    send: string;
    sending: string;
    sentHeading: string;
    sentText: string;
    errorText: string;
  };
};

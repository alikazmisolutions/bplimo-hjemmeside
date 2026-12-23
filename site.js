// Every page: header, phone menu and the bar with call, WhatsApp and book
const $ = id => document.getElementById(id);
const header = $('header'), menu = $('menu'), menuBtn = $('menu-btn'), dock = $('dock'), booking = $('booking'), menuText = menuBtn.textContent;

// The header turns black once the opening photo starts to leave
const onScroll = () => {
  header.classList.toggle('is-solid', scrollY > 40);
  // bar with call, WhatsApp and book: always there on phones, below the opening on tablets, gone at the booking form
  const atForm = !!booking && booking.getBoundingClientRect().top <= innerHeight * .88;
  dock.classList.toggle('is-on', !atForm && scrollY > innerHeight * .7); dock.classList.toggle('is-off', atForm);
};
onScroll(); addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);

// On phones the menu covers the page
const setMenu = open => {
  menu.classList.toggle('is-open', open); menuBtn.setAttribute('aria-expanded', open); menuBtn.textContent = open ? menuBtn.dataset.close : menuText;
  document.documentElement.style.overflow = open ? 'hidden' : '';
  for (const el of [$('indhold'), document.querySelector('.foot'), dock]) el.inert = open;
};
menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); } });
matchMedia('(min-width: 900px)').addEventListener('change', () => setMenu(false));

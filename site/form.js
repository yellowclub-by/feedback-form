'use strict';

const form = document.querySelector('#feedback');
const steps = [...document.querySelectorAll('.step')];
const moods = ['Могло быть и лучше', 'По-разному', 'Понравилось', 'В восторге!'];
const titles = ['О занятиях', 'Впечатления', 'Умения и идеи', 'Трудности и пожелания', 'Подпись'];
const lastStep = steps.length - 1;
const moodGroup = document.querySelector('#moods');
const back = document.querySelector('#back');
const next = document.querySelector('#next');
const statusText = document.querySelector('#status');
const endpoint = window.FEEDBACK_ENDPOINT.trim();
let step = 0;
let sending = false;
let responseId = '';

for (const [index, mood] of moods.entries()) {
  const label = document.createElement('label');
  label.className = 'mood';
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'mood';
  input.value = mood;
  input.required = true;
  const tile = document.createElement('span');
  tile.className = 'tile';
  const face = document.createElement('span');
  face.className = 'face';
  face.dataset.face = index;
  face.setAttribute('aria-hidden', 'true');
  const mouth = document.createElement('i');
  mouth.className = 'mouth';
  face.append(mouth);
  tile.append(face, mood);
  label.append(input, tile);
  moodGroup.append(label);
}

const officeInput = document.querySelector('#office');
const linkedOffice = new URLSearchParams(location.search).get('office');
const officeCode = (linkedOffice || '').trim().toUpperCase();
if ([...officeInput.options].some(option => option.value === officeCode)) officeInput.value = officeCode;
const value = id => document.getElementById(id).value.trim();

function answers() {
  return {
    mood: form.elements.mood.value,
    memory: value('memory'),
    favorite: value('favorite'),
    skill: value('skill'),
    project: value('project'),
    difficulty: value('difficulty'),
    wish: value('wish'),
    student: value('student'),
    office: officeInput.value
  };
}

function review() {
  const data = answers();
  const list = document.querySelector('#review');
  list.replaceChildren();
  for (const [label, text] of [
    ['Впечатление', data.mood],
    ['Мне запомнилось', data.memory],
    ['Моя любимая работа или задача', data.favorite],
    ['У меня получается', data.skill],
    ['Моя идея для следующего занятия', data.project],
    ['Мне было трудно', data.difficulty],
    ['Мне бы хотелось', data.wish]
  ]) {
    if (!text) continue;
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = text;
    list.append(term, description);
  }
}

function showStep(number, focus = true) {
  step = number;
  steps.forEach((panel, index) => {
    panel.hidden = index !== step;
    for (const control of panel.querySelectorAll('input, textarea, select')) control.disabled = panel.hidden;
  });
  document.querySelector('#counter').textContent = 'Шаг ' + (step + 1) + ' из ' + steps.length;
  document.querySelector('#sectionName').textContent = titles[step];
  document.querySelectorAll('.track i').forEach((bar, index) => bar.classList.toggle('on', index <= step));
  back.hidden = step === 0;
  next.textContent = step === lastStep ? (endpoint ? 'Отправить' : 'Завершить просмотр') : 'Дальше';
  statusText.textContent = step === lastStep && !endpoint ? 'Режим просмотра. Ответы пока не отправляются в клуб.' : '';
  if (step === lastStep) review();
  if (focus) steps[step].querySelector('h2').focus();
}

back.addEventListener('click', () => { if (!sending) showStep(step - 1); });
form.addEventListener('input', event => event.target.setCustomValidity(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  for (const field of steps[step].querySelectorAll('textarea[required], #student')) {
    if (!field.value.trim()) {
      field.setCustomValidity('Напиши ответ, чтобы продолжить.');
      field.reportValidity();
      return;
    }
  }
  if (step < lastStep) {
    showStep(step + 1);
    return;
  }
  if (endpoint) {
    responseId ||= crypto.randomUUID();
    const payload = { id: responseId, ...answers() };
    sending = true;
    back.disabled = next.disabled = true;
    officeInput.disabled = document.querySelector('#student').readOnly = true;
    statusText.textContent = 'Записываем ответ…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', body: new URLSearchParams(payload),
        credentials: 'omit', signal: controller.signal
      });
      if (!response.ok) throw new Error();
      const receipt = await response.json();
      if (!receipt.ok || receipt.id !== responseId) throw new Error();
      if (receipt.previous) document.querySelector('#done p').textContent = 'Первый отправленный вариант уже записан. Можно закрыть страницу.';
    } catch {
      statusText.textContent = 'Не удалось подтвердить запись. Ответы остались здесь. Проверь подключение и нажми «Отправить» ещё раз.';
      return;
    } finally {
      clearTimeout(timer);
      sending = false;
      back.disabled = next.disabled = false;
      officeInput.disabled = document.querySelector('#student').readOnly = false;
    }
  } else {
    document.querySelector('#done h2').textContent = 'Просмотр завершён';
    document.querySelector('#done p').textContent = 'Это была пробная анкета. Ответы остались на этой странице.';
  }
  form.hidden = true;
  document.querySelector('#done').hidden = false;
  document.querySelector('#done h2').focus();
});

showStep(0, false);
form.hidden = false;

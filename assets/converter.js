// The Custom GPT converter (custom-gpts-retiring.html, ghostype-chrome #152). A GPT's name,
// optional description and instructions become:
//   - a Skill: a SKILL.md in the Agent Skills format (frontmatter with name and description, then
//     the instructions), which Ghostype's Import from a file reads as a Quickprompt;
//   - the suggested Trigger (the Skill's name, which is also the Trigger Ghostype gives it);
//   - the Quickprompt text (the instructions, as the Skill holds them).
// Everything happens in the visitor's browser: nothing is sent anywhere. The download is a Blob.
// Runs in Node too (tests/converter.spec.js).
(function (root) {
  'use strict';

  /** The limits, with the reason for each. */
  const LIMITS = {
    name: 100,
    description: 1024, // a Skill's description limit
    instructions: 8000 // a GPT's own instructions limit
  };

  const MESSAGES = {
    noName: 'Paste your GPT\'s name.',
    noInstructions: 'Paste your GPT\'s instructions.',
    longName: `The name is too long: at most ${LIMITS.name} characters.`,
    longDescription: `The description is too long: at most ${LIMITS.description.toLocaleString('en')} characters, a Skill's limit.`,
    longInstructions: `The instructions are too long: at most ${LIMITS.instructions.toLocaleString('en')} characters, a GPT's own limit.`
  };

  /**
   * A Skill's name, which Ghostype also uses as the Trigger: lowercase a–z, digits and single
   * hyphens, at most 64 characters (accents dropped: "Éditeur" gives "editeur"). "custom-gpt" when
   * the name has no such letter.
   */
  function skillName(name) {
    const slug = String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64).replace(/-+$/, '');
    return slug || 'custom-gpt';
  }

  /** One line, single spaces. */
  const oneLine = text => String(text || '').replace(/\s+/g, ' ').trim();

  /**
   * { errors: [] , name, trigger, description, quickprompt, skill, fileName } for a GPT's
   * { name, description?, instructions }; or { errors: [messages] } when the input can't be used.
   */
  function convert({ name = '', description = '', instructions = '' }) {
    const gptName = oneLine(name);
    const about = oneLine(description);
    const text = String(instructions).replace(/\r\n?/g, '\n').trim();
    const errors = [];
    if (!gptName) errors.push(MESSAGES.noName);
    else if (gptName.length > LIMITS.name) errors.push(MESSAGES.longName);
    if (about.length > LIMITS.description) errors.push(MESSAGES.longDescription);
    if (!text) errors.push(MESSAGES.noInstructions);
    else if (text.length > LIMITS.instructions) errors.push(MESSAGES.longInstructions);
    if (errors.length) return { errors };

    const slug = skillName(gptName);
    const shown = about || `The instructions of the custom GPT “${gptName}”.`;
    // A JSON string is a valid YAML double-quoted scalar, so any description is safe.
    const skill = ['---', `name: ${slug}`, `description: ${JSON.stringify(shown)}`, '---', text].join('\n');
    return { errors, name: slug, trigger: `/${slug}`, description: shown, quickprompt: text, skill, fileName: 'SKILL.md' };
  }

  /** Wires the page's converter (#converter): the form, the download and the Copy button. */
  function wire(section) {
    const form = section.querySelector('form');
    const error = section.querySelector('.converter-error');
    const result = section.querySelector('.converter-result');
    const text = section.querySelector('#quickprompt-text');
    const copy = section.querySelector('.converter-copy');
    let made = null;

    form.addEventListener('submit', event => {
      event.preventDefault();
      const field = id => form.querySelector(id).value;
      made = convert({ name: field('#gpt-name'), description: field('#gpt-description'), instructions: field('#gpt-instructions') });
      error.textContent = made.errors.join(' ');
      error.hidden = !made.errors.length;
      result.hidden = !!made.errors.length;
      if (made.errors.length) { made = null; return; }
      section.querySelector('.converter-trigger').textContent = made.trigger;
      text.value = made.quickprompt;
    });

    // A Blob URL: the file is made here, not fetched.
    section.querySelector('.converter-download').addEventListener('click', () => {
      if (!made) return;
      const url = URL.createObjectURL(new Blob([made.skill], { type: 'text/markdown;charset=utf-8' }));
      const link = Object.assign(document.createElement('a'), { href: url, download: made.fileName });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text.value);
        copy.textContent = 'Copied';
      } catch {
        text.select();
        copy.textContent = 'Couldn\'t copy: select the text and copy it';
      }
      setTimeout(() => { copy.textContent = 'Copy the text'; }, 2000);
    });
  }

  const api = { convert, skillName, LIMITS, MESSAGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.GhostypeConverter = api;
    const section = document.getElementById('converter');
    if (section) wire(section);
  }
})(typeof self !== 'undefined' ? self : this);

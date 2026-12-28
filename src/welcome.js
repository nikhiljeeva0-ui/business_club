import { mark, arrow } from './layout.js';
import { confirmation, topics } from './inbox.js';

// A paper plane ties the welcome illustration to the president's mailbox.
function flight() {
  return `<svg class="flight" viewBox="0 0 420 158" fill="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <path class="trail" d="M14 121C99 159 192 114 181 64C173 27 119 52 145 91C176 140 250 129 317 71" stroke="#2344dc" stroke-dasharray="7 9" stroke-width="3"/>
    <g class="plane" stroke="#152eaa" stroke-width="3.5">
      <path fill="#fffcf5" d="M279 43L398 12L357 115L333 75L304 92L310 64Z"/>
      <path fill="#8ba7ff" d="M310 64L398 12L326 74L304 92Z"/>
      <path fill="#2344dc" d="M326 74L398 12L357 115Z"/>
      <path fill="#12277d" d="M326 74L333 81L304 92Z"/>
      <path d="M370 108L385 73M379 109L389 87" stroke="#ff6932"/>
    </g>
    <g class="twinkle" fill="#fe6329">
      <path d="M79 31Q81 53 103 55Q82 57 79 79Q77 57 55 55Q77 53 79 31"/>
      <path d="M240 99Q242 115 258 117Q242 119 240 135Q238 119 222 117Q238 115 240 99" fill="#ffb212"/>
    </g>
  </svg>`;
}

export function intro() {
  return `<div class="splash" aria-hidden="true">
    <div class="welcome">${flight()}
      <div class="welcome-brand">${mark} PW IOI</div>
      <strong>Business <em>Club.</em></strong>
      <div class="welcome-year">2026–27</div>
      <div class="paper-strips"><i></i><i></i><i></i><i></i><i></i></div>
    </div><small>Tap or press any key to skip</small>
  </div>`;
}

export function connect(sent) {
  return `<section id="connect" aria-labelledby="contact-title">
    <div class="wrap contact-grid reveal">
      <div class="contact-copy">
        <h2 id="contact-title">Connect with<br> the <em>President.</em></h2>
        <p>Pitch an event, ask a question or team up on a project.</p>
        <div class="actions membership"><a class="btn" href="/join">Join the club ${arrow}</a>
          <a class="text-link" href="/dashboard">Dashboard ${arrow}</a></div>
        ${flight()}
      </div>
      <form id="contact-form" class="editor" method="post" action="/connect" aria-labelledby="contact-title">
        <div class="pair">
          <label>Full name<input name="name" autocomplete="name" maxlength="80" required></label>
          <label>Email address<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
        </div>
        <div class="pair">
          <label>Course &amp; year (optional)<input name="course" maxlength="80" placeholder="BTech, Year 2"></label>
          <label>Topic<select name="topic" required>
            <option value="">Choose a topic</option>${topics.map(t=>`<option>${t}</option>`).join('')}
          </select></label>
        </div>
        <label hidden>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
        <label>Message<textarea rows="4" name="message" maxlength="1000" placeholder="What’s on your mind?" required></textarea></label>
        <p class="privacy">Your details go to the president’s private inbox and stay off the public site.</p>
        <button class="btn" type="submit"><span>Send message</span> ${arrow}</button>
        <p role="status" aria-live="polite" aria-atomic="true">${sent?confirmation:''}</p>
      </form>
    </div>
  </section>`;
}

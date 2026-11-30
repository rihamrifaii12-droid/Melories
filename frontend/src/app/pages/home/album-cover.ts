import { Component } from '@angular/core';

@Component({
  selector: 'mel-album-cover',
  template: `
    <figure>
      <svg viewBox="0 0 560 500" fill="none" stroke="var(--chocolate)" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Pochette gravée avec arche, soleil couchant, disque, oud et violon">
        <path d="M93 422V235a163 163 0 0 1 326 0v187Z" fill="var(--apricot-light)" />
        <path d="M106 409V235a150 150 0 0 1 300 0v174Z" />
        <path d="M114 401V235a142 142 0 0 1 284 0v166Z" stroke-dasharray="1 5" />
        <path d="M136 310a62 62 0 0 1 124 0Z" fill="var(--apricot)" />
        <path d="M116 310h173m-161 9h146m-133 10h120m-104 10h80m-68 9h49" />
        <g class="disc">
          <circle cx="401" cy="272" r="129" fill="var(--chocolate)" />
          <circle cx="401" cy="272" r="119" stroke="var(--pink)" opacity=".55" />
          <circle cx="401" cy="272" r="104" stroke="var(--ivory)" opacity=".4" />
          <circle cx="401" cy="272" r="90" stroke="var(--pink)" opacity=".5" />
          <path d="M311 213a107 107 0 0 1 65-48m91 190a105 105 0 0 1-52 21" stroke="var(--ivory)" opacity=".6" />
          <circle cx="401" cy="272" r="48" fill="var(--burgundy)" stroke="var(--apricot)" />
          <circle cx="401" cy="272" r="4" fill="var(--ivory)" />
          <path d="M380 253q24-18 46 0m-46 36q24 18 46 0" stroke="var(--apricot)" />
        </g>
        <path d="M233 262c-20-4-55 13-65 33-14 28 14 48 36 32 19-14 32-43 29-65l45-37 5-12-11 4-8 12-38 36" fill="var(--ivory)" />
        <ellipse cx="198" cy="302" rx="12" ry="9" transform="rotate(-40 198 302)" />
        <path d="m188 318 84-96m-80 95 83-96m-97 86 13 10m-13-24q14-17 33-21" />
        <path d="M277 325c-7-11-18-8-22 0-3 6 3 9-1 13-4 5-9 0-14 6-7 9-4 21 5 24s19-3 20-10c1-5-3-7 1-12 4-4 8 0 14-4 5-5 4-11-1-16l32-32 6-3-2-6-6 2-4 6Z" fill="var(--pink-light)" />
        <path d="m245 356 67-67m-64 71 67-69m-72 59 12 9m-19 18 97-75" />
        <path d="M60 435q56-14 75-76m-52 64q4-32-14-55m29 41q24-8 39-25" />
        <path d="M89 417q-22-9-24-26 20 1 24 26Zm17-14q15-24 34-17-12 15-34 17Zm16-27q-11-20-1-29 12 12 1 29Z" fill="var(--olive)" />
        <path d="M72 381q-22 1-22-13 6-11 21 2-9-19 4-21 11 2 6 20 18-13 23 0 1 13-24 12Zm61-18q-19-4-14-14 7-8 17 4-2-17 9-16 9 5 1 18 15-4 17 6-4 11-27 4Z" fill="var(--pink)" />
        <g class="notation" fill="var(--chocolate)">
          <path d="M285 129v-30q16 8 11 16m25 11V96q17 8 10 16" fill="none" />
          <ellipse cx="281" cy="130" rx="6" ry="3" transform="rotate(-24 281 130)" />
          <ellipse cx="317" cy="128" rx="6" ry="3" transform="rotate(-24 317 128)" />
        </g>
        <path d="M458 107h16m-8-8v16m27 6h10m-5-5v10M53 264h20m-10-10v20" opacity=".7" />
      </svg>
      <figcaption>pour ne jamais oublier…</figcaption>
    </figure>
  `,
  styles: [`
    figure { position: relative; margin: 0; }
    svg { display: block; width: 100%; height: auto; }
    figcaption { position: absolute; right: 5%; bottom: 4%; color: var(--burgundy);
      font: 1.45rem var(--font-hand); transform: rotate(-6deg); }
    .disc { transform-origin: 401px 272px; animation: spin 54s linear infinite; }
    .notation { animation: float 6s ease-in-out infinite alternate; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes float { to { transform: translateY(-9px); } }
    @media (prefers-reduced-motion: reduce) { .disc, .notation { animation: none; } }
  `],
})
export class AlbumCoverComponent {}

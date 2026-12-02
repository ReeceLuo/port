/** Single source of truth for identity + links. */
export const site = {
  name: 'Reece Luo',
  title: 'Software Engineer',
  tagline: 'One sentence about what you do.',
  description: 'Portfolio of Reece Luo: experience and projects.',
  email: 'reece.w.luo@vanderbilt.edu',
  /** LeetCode username, for the contribution graph on the Learning tab */
  leetcode: 'ReeceLuo',
  links: [
    { label: 'GitHub', href: 'https://github.com/ReeceLuo' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/reece-luo/' },
  ],
  /** Background scene key from src/ascii/scenes/index.ts */
  backgroundScene: 'plasma',
} as const;

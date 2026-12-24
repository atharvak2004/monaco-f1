// ─────────────────────────────────────────────────────────────
//  EDIT THIS FILE. Everything written on the island comes from here.
//  Text marked "Sample" is placeholder: replace it with your own.
// ─────────────────────────────────────────────────────────────
export const content = {
  // Giant knockable letters. Up to about 12 characters looks best.
  name: 'YOUR NAME',
  role: 'Creative developer',

  about: {
    title: 'About me',
    paragraphs: [
      'Sample text. Say who you are and what you make, in two or three sentences.',
      'Sample text. Add what you are working on now, and what kind of work you want next.',
    ],
  },

  // One billboard each. Four fit along the road.
  // image is optional: put a file in /public and write '/my-image.jpg'
  projects: [
    { title: 'Project one', text: 'Sample text. What it is, who it was for, and what you did.', tags: ['Three.js', 'Design'], url: '', image: '', color: '#e4572e' },
    { title: 'Project two', text: 'Sample text. What it is, who it was for, and what you did.', tags: ['React', 'API'], url: '', image: '', color: '#1b7f79' },
    { title: 'Project three', text: 'Sample text. What it is, who it was for, and what you did.', tags: ['Mobile'], url: '', image: '', color: '#3f4fa3' },
    { title: 'Project four', text: 'Sample text. What it is, who it was for, and what you did.', tags: ['Game'], url: '', image: '', color: '#c98a12' },
  ],

  // One crate each, stacked 4 + 3 + 2. Up to 9.
  skills: ['HTML', 'CSS', 'JS', 'React', 'Three.js', 'Node', 'Figma', 'Git', 'SQL'],

  // Links with an empty url are shown as "add your link".
  contact: [
    { label: 'Email', url: '' },          // 'mailto:you@example.com'
    { label: 'GitHub', url: '' },         // 'https://github.com/you'
    { label: 'LinkedIn', url: '' },
  ],
}

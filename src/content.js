// ─────────────────────────────────────────────────────────────
//  EDIT THIS FILE. Everything written around the circuit comes from here.
// ─────────────────────────────────────────────────────────────
export const content = {
  // Shown on the start gantry, the car, the barriers and in giant harbour letters.
  name: 'Atharva Kadam',
  role: 'Software Engineer, Full-Stack Developer',

  // Your car. number: 1 to 3 characters. color: any CSS colour.
  car: { number: '02', color: '#b30009' },

  about: {
    title: 'About me',
    paragraphs: [
      'I am a software engineer in Pune, India. I build full-stack web apps with React.js, Next.js, Django and Node.js.',
      'I have worked with REST and GraphQL APIs, real-time systems, Docker and CI/CD across healthcare, education and e-commerce.',
    ],
    sections: [
      { title: 'Experience', items: [
        { title: 'Full-Stack Developer, Prushal Technology', when: 'July 2026 to present', text: 'I own end-to-end delivery of client applications, including GitHub Actions CI/CD deployment over SSH.' },
        { title: 'Full-Stack Developer Intern, Prushal Technology', when: 'Sept 2025 to June 2026', text: 'Built React and Redux admin dashboards for chatbot and voice-bot configuration (Infi), and optimized WebSocket latency.' },
      ] },
      { title: 'Education', items: [
        { title: 'B.Tech, Computer Science (AI & Machine Learning)', when: '2022 to 2026', text: 'G.H. Raisoni College of Engineering, Pune' },
      ] },
      { title: 'Achievements', items: [
        { title: 'HackHazards Hackathon', when: '2025', text: 'Built a full-stack solution in a 24-hour sprint with a cross-functional team.' },
        { title: 'Runner-up, TATA Crucible Campus Quiz', when: '2024', text: 'Recognized among 300+ participants nationwide.' },
        { title: 'Smart India Hackathon', when: '2023', text: 'Selected among the top 50 teams from 500+ entries.' },
      ] },
    ],
  },

  // One gantry over the track each, up to four.
  // screenshot is shown on the garage's wall screen (16:10, for example 1440 x 900).
  // image is optional artwork for the sign over the track. Files go in /public, written as './projects/lms.jpg'
  projects: [
    { title: 'LMS', kind: 'Learning & Assessment Platform', text: 'Client work at Prushal Technology.',
      points: ['Student and admin interfaces with React, Redux and Django REST APIs.', 'Assessment management with 7 question types, and Stripe payments.', 'A Docker-sandboxed code runner for Python, C++ and Java.', 'SEO optimizations on learner-facing pages.'],
      tags: ['React.js', 'Redux', 'Django REST Framework', 'Docker'], url: 'http://lms.indeedinspiring.com/', screenshot: './projects/lms.jpg', image: '', color: '#e4572e' },
    { title: 'Monaco F1 Portfolio', kind: 'Interactive 3D Website', text: 'Personal project. You are in it right now.',
      points: ['A drivable F1 car on a street circuit built from the real Monaco track layout.', 'Lap timing, start lights, a battery boost, driving help and an autopilot.', 'A 3D pit garage that presents my work, on desktop and touch screens.', 'Engine sound generated in the browser, with no audio files.'],
      // Add the web address to url once the site is online, and a Visit button appears.
      tags: ['Three.js', 'JavaScript', 'Vite', 'Web Audio API'], url: '', screenshot: './projects/f1-portfolio.jpg', image: '', color: '#b30009' },
    { title: 'Flowers & Garlands', kind: 'E-Commerce Platform', text: 'Client work at Prushal Technology.',
      points: ['Next.js storefront and admin panel with product listings, category filtering and cart workflows.', 'Django backend with GraphQL APIs, and WebSockets for real-time updates.'],
      tags: ['Next.js', 'Django', 'GraphQL', 'WebSockets', 'Tailwind CSS'], url: 'https://www.flowersandgarlands.com/', screenshot: './projects/flowers-and-garlands.jpg', image: '', color: '#3f4fa3' },
    { title: 'Skillora', kind: 'Peer-to-Peer Mentorship Platform', text: 'Personal project.',
      points: ['Mentor and mentee discovery, session scheduling and real-time chat.', 'JWT authentication and role-based route protection.', 'MongoDB models for users, sessions and messages.'],
      tags: ['React.js', 'Node.js', 'Express.js', 'MongoDB'], url: 'https://skillora-two.vercel.app/', screenshot: './projects/skillora.jpg', image: '', color: '#c98a12' },
  ],

  // Printed along the trackside barriers. The first 7 are used.
  skills: ['React.js', 'Next.js', 'Node.js', 'Django', 'TypeScript', 'Docker', 'MongoDB'],

  // Shown in the skills panel.
  skillGroups: [
    ['Languages', 'JavaScript (ES6+), TypeScript, Python, Java, SQL'],
    ['Frontend', 'React.js, Next.js, Redux, Tailwind CSS, Bootstrap'],
    ['Backend', 'Node.js, Express.js, Django, REST APIs, GraphQL, WebSockets, JWT'],
    ['Database', 'MongoDB, MySQL'],
    ['DevOps and tools', 'Docker, Git, GitHub Actions, Linux, CI/CD, Postman, Figma'],
    ['Core CS', 'DSA, OOP, MVC, DBMS, Computer Networks, System Design'],
  ],

  contact: [
    { label: 'Email', note: 'atharvakadam631@gmail.com', url: 'mailto:atharvakadam631@gmail.com' },
    { label: 'LinkedIn', note: 'atharva-kadam', url: 'https://linkedin.com/in/atharva-kadam-365170326' },
    { label: 'GitHub', note: 'atharvak2004', url: 'https://github.com/atharvak2004' },
    { label: 'Website', note: 'atharvakadam.in', url: 'https://atharvakadam.in' },
  ],
}

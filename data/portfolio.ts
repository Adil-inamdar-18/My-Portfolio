import type { CinematicData } from '@/components/cinematic';

/**
 * ✏️ Sirf yehi file edit karni hai. Content Adil Amjadkhan Inamdar ke resume se liya gaya hai.
 * Jo field khali / missing hai woh section mein dikhta hi nahi.
 *
 * Images/videos: files ko /public mein rakho aur "/projects/shot.webp" jaise path do
 * (project cards par image/video add karne ke liye `image` / `video` fields uncomment karo).
 */
export const portfolio: CinematicData = {
  name: 'Adil Amjadkhan Inamdar',
  role: 'MERN Stack Developer',

  intro:
    'MERN Stack Developer with hands-on experience building and deploying full-stack web applications using MongoDB, Express.js, React.js, and Node.js. ' +
    'Completed a 6-month professional internship and MERN Stack training program at Codempower. ' +
    'Experienced in REST API development, JWT authentication, database design, cloud deployment, and responsive user interfaces.',

  // Scene 02 — The Journey
  education: [
    {
      title: 'Bachelor of Applications (BCA)',
      period: '2025',
    },
    {
      title: 'MERN Stack Development Program',
      subtitle: 'Codempower',
      period: '2026',
    },
    {
      title: 'Master of Computer Applications (MCA)',
      period: 'Expected 2027',
    },
  ],

  // Scene 03 — The Storm
  skills: [
    { name: 'JavaScript (ES6+)', category: 'Languages' },
    { name: 'TypeScript', category: 'Languages' },
    { name: 'React.js', category: 'Frontend' },
    { name: 'Next.js', category: 'Frontend' },
    { name: 'HTML5', category: 'Frontend' },
    { name: 'CSS3', category: 'Frontend' },
    { name: 'Bootstrap', category: 'Frontend' },
    { name: 'Tailwind', category: 'Frontend' },
    { name: 'GSAP', category: 'Frontend' },
    { name: 'Framer Motion', category: 'Frontend' },
    { name: 'Node.js', category: 'Backend & APIs' },
    { name: 'RESTful APIs', category: 'Backend & APIs' },
    { name: 'JWT', category: 'Backend & APIs' },
    { name: 'OAuth 2.0', category: 'Backend & APIs' },
    { name: 'MongoDB', category: 'Databases' },
    { name: 'MySQL', category: 'Databases' },
    { name: 'PostgreSQL', category: 'Databases' },
    { name: 'Supabase', category: 'Databases' },
    { name: 'AWS (EC2, S3)', category: 'Cloud & DevOps' },
    { name: 'GitHub Actions', category: 'Cloud & DevOps' },
    { name: 'CI/CD', category: 'Cloud & DevOps' },
    { name: 'Vercel', category: 'Cloud & DevOps' },
    { name: 'Render', category: 'Cloud & DevOps' },
    { name: 'Netlify', category: 'Cloud & DevOps' },
    { name: 'Git', category: 'Tools' },
    { name: 'Postman', category: 'Tools' },
    { name: 'Jest', category: 'Tools' },
  ],

  // Scene 04 — The Creations
  projects: [
    {
      title: 'Kalycor — Talent & Workforce Solutions Platform',
      description:
        'Built a recruitment company website in Next.js and React with pages for services, industries, job search, and resume submission. Made the layout responsive and added clear navigation and SEO tags across 25+ pages. Deployed it on Vercel and linked it to four sister-business sites.',
      theme: 'business',
      tech: ['Next.js', 'React', 'Vercel'],
      live: 'https://kalycor-app.vercel.app/',
    },
    {
      title: 'NB Business Solutions (NBBS)',
      description:
        'Built a responsive consulting website in Next.js that serves small businesses. Added a blog, case studies, FAQs, testimonials, and a contact form, with SEO tags and links to the firm’s three product sites.',
      theme: 'business',
      tech: ['Next.js'],
      live: 'https://nbbs-app.vercel.app/',
    },
    {
      title: 'B-App — Smart Bill & Expense Tracker',
      description:
        'Team project (4 members). Developed a full-stack MERN expense-tracking application with JWT/OTP authentication, RESTful APIs, and bill, budget, and category management. Built responsive React.js frontend modules and integrated OCR (Tesseract.js) for automatic bill data extraction, reducing manual data entry.',
      theme: 'finance',
      tech: ['MongoDB', 'Express.js', 'React.js', 'Node.js', 'JWT', 'Tesseract.js'],
    },
    {
      title: 'Employee Management System',
      description:
        'Developed a full-stack employee management platform that streamlines employee records, attendance tracking, leave requests, and administrative operations. Implemented role-based access control for administrators and employees with secure authentication workflows, secure REST APIs, and responsive dashboards.',
      theme: 'dashboard',
      tech: ['Node.js', 'Express.js', 'MongoDB', 'JWT'],
      github: 'https://github.com/Adil-inamdar-18/mern-showcase/tree/main/Employee%20Management%20System',
    },
    {
      title: 'AI Website Builder',
      description:
        'Developed an AI-powered platform that reduces website creation time by generating layouts and content from user prompts. Built dynamic React components with real-time preview functionality, integrated AI workflows to automate website creation, and implemented a responsive UI on a scalable MERN architecture.',
      theme: 'ai',
      tech: ['React', 'MERN'],
      github: 'https://github.com/Adil-inamdar-18/AI-Workspace/tree/main/1.websiteBuilder',
    },
  ],

  // Scene 05 — The Escape
  experience: [
    {
      title: 'Web Development',
      org: 'NerdTech Softwares LLC',
      period: 'Aug 2026 — Present · Nashik',
      description:
        'Contributing to web application development as part of a software engineering team. Working across application components while following team development, debugging, and code quality practices.',
    },
    {
      title: 'Full-Stack Software Development Intern',
      org: 'Denk Fabrik Tech Solutions',
      period: 'Feb 2026 — Aug 2026 · Nashik',
      description:
        'Developed backend functionality for B-App (BillWise), a MERN-based expense management application using Node.js, Express.js, and MongoDB, with REST APIs for expense, bill, budget, and category management. Implemented JWT authentication and OTP verification for secure user access, and integrated Tesseract.js OCR to extract information from bills. Worked with a 4-member Agile team using Git and GitHub.',
    },
  ],
  achievements: [
    'MERN Stack Developer Certification — Codempower',
    '6-Month MERN Stack Internship Completion Certificate — Codempower',
  ],

  // Scene 06 — The Final Horizon
  contact: {
    email: 'adilinamdar617@gmail.com',
    phone: '+91 7057835221',
    socials: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/adil-inamdar/' },
      { label: 'GitHub', url: 'https://github.com/Adil-inamdar-18' },
      { label: 'Youtube', url: 'https://www.youtube.com/@codewithbatman' },
      { label: 'Portfolio', url: 'https://adil-inamdar-portfolio.vercel.app/' },
    ],
    // 📺 YouTube channel link yahan paste karo (jab tak khali hai, card pe "Coming soon" dikhega)
    youtube: '',
  },
};
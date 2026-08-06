import {ChangeDetectionStrategy, Component, signal, computed, Pipe, PipeTransform, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import { jsPDF } from 'jspdf';
import { TimeToHireChart, SourceEffectivenessChart, PipelineFunnelChart } from './analytics-charts';
import { ProfileVerificationService, CandidateVerificationResponse } from './profile-verification.service';

export interface JobDescription {
  title: string;
  meta: string;
  overview: string;
  responsibilities: string[];
  requirements: string[];
  whyJoinUs: string;
}

export interface BehavioralQuestion {
  id: number;
  category: string;
  targetSkill: string;
  question: string;
  lookFor: string;
  followUp: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  modelUsed?: string;
  thinkingEnabled?: boolean;
}

export interface ScorecardRecommendation {
  recommendation: string;
  weightedScore: number;
  executiveSummary: string;
  keyStrengths: string[];
  areasToProbe: string[];
}

export interface CandidateComment {
  id: string;
  author: string;
  role: string;
  avatar: string;
  rating: number;
  text: string;
  timestamp: string;
}

export interface CandidateEmailLog {
  id: string;
  templateType: 'confirm' | 'reminder' | 'feedback' | 'offer';
  subject: string;
  body: string;
  sentAt: string;
  status: 'Sent' | 'Scheduled' | 'Opened';
}

export interface CandidateProfile {
  id: string;
  name: string;
  role: string;
  avatar: string;
  stage: 'Sourced' | 'Screened' | 'Interviewing' | 'Offer Sent' | 'Hired';
  matchScore: number;
  appliedDate: string;
  source: 'LinkedIn' | 'Referral' | 'Inbound' | 'Agency';
  email: string;
  phone: string;
  socials: {
    linkedin?: string;
    github?: string;
    portfolio?: string;
  };
  skillsAssessment: { name: string; score: number }[];
  references: { name: string; title: string; company: string; status: 'Verified' | 'Pending'; note: string }[];
  comments: CandidateComment[];
  communicationHistory: CandidateEmailLog[];
  aiMatchDetails: {
    strengths: string[];
    gaps: string[];
    reasoning: string;
  };
}

export interface RoleTemplate {
  id: string;
  title: string;
  department: string;
  experienceLevel: string;
  description: string;
  questions: BehavioralQuestion[];
}

export interface EmployeeReferral {
  id: string;
  candidateName: string;
  role: string;
  referrerName: string;
  referrerEmail: string;
  dateSubmitted: string;
  status: 'Sourced' | 'In Pipeline' | 'Hired' | 'Not a Fit';
  bonusStatus: 'Pending 90 Days' | 'Eligible for Payout' | 'Paid ($2,500)';
}

@Pipe({
  name: 'filterStage',
  standalone: true
})
export class FilterStagePipe implements PipeTransform {
  transform(candidates: CandidateProfile[], stage: string): CandidateProfile[] {
    if (!candidates || !stage) return [];
    return candidates.filter(c => c.stage === stage);
  }
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [CommonModule, FilterStagePipe, TimeToHireChart, SourceEffectivenessChart, PipelineFunnelChart],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  // Navigation & View State
  activeTab = signal<'deliverables' | 'ats' | 'scorecard' | 'analytics' | 'templates' | 'chatbot'>('deliverables');

  // Theme Switching & Resilient Fallback System
  currentTheme = signal<'frosted-slate' | 'frosted-ember' | 'paper-light' | 'signal-emerald'>('frosted-slate');
  fallbackModeActive = signal<boolean>(false);

  // Candidate Scorecard Evaluation State
  candidateName = signal<string>('Alex Rivera');
  candidateRole = signal<string>('Senior Product Designer Candidate');
  ratings = signal<Record<number, {score: number; note: string}>>({
    1: { score: 5, note: 'Strong proactive ownership framing unclear roadmap' },
    2: { score: 4, note: 'Good mentorship empathy with junior designer' },
    3: { score: 5, note: 'Resolved PM disagreement using qualitative data' },
    4: { score: 4, note: 'Handled complex table layout with progressive disclosure' },
    5: { score: 4, note: 'Quickly pivoted when usability test failed' },
    6: { score: 5, note: 'Aligned UX KPIs directly with retention metrics' },
    7: { score: 4, note: 'Smart use of design tokens vs new components' },
    8: { score: 5, note: 'Eng co-design session was mutual and respectful' },
    9: { score: 4, note: 'Prioritized core V1 flows under tight deadline' },
    10: { score: 4, note: 'Smooth mental model transition for existing dashboard users' }
  });
  scorecardResult = signal<ScorecardRecommendation | null>({
    recommendation: 'Strong Hire',
    weightedScore: 88,
    executiveSummary: 'Alex Rivera demonstrated high ownership, strategic design thinking, and excellent cross-functional collaboration. The candidate provided structured STAR evidence with clear metrics and user-centric framing.',
    keyStrengths: [
      'High ownership in ambiguous roadmap definition',
      'Data-driven conflict resolution with PM/Eng leads',
      'Strategic alignment of design tokens with business growth'
    ],
    areasToProbe: [
      'Scalability of complex 10,000-row table edge cases in Protopie'
    ]
  });
  isEvaluatingScorecard = signal<boolean>(false);
  scorecardError = signal<string | null>(null);

  // Input raw notes
  notes = signal<string>(`Role: Sr. Product Designer — Analytics & Core UI
Experience: 5+ years in SaaS & data-dense applications
Tech: Expert Figma systems builder, Protopie a strong plus, design tokens
Soft skills: High ownership, ability to handle ambiguity, mentorship for junior & mid-level designers, strong communication with Eng/PMs.
Project: Revamping our core analytics dashboard from the ground up for 50k+ daily active users.
Vibe: Direct, collaborative, design-led, fast-paced.
Salary: $140k - $170k base + equity • Remote (Global)`);

  // AI Generation configuration
  selectedModel = signal<'gemini-3.5-flash' | 'gemini-3.1-pro-preview' | 'gemini-3.1-flash-lite'>('gemini-3.5-flash');
  useThinking = signal<boolean>(false);
  isGenerating = signal<boolean>(false);
  errorMsg = signal<string | null>(null);

  // Deliverables state (initialized with high-quality default data)
  jd = signal<JobDescription>({
    title: 'Senior Product Designer — Analytics & Core UI',
    meta: 'Remote (Global) • Full-time • $140k - $170k Base + Equity',
    overview: 'Are you a designer who thrives in the space between ambiguity and pixel-perfection? We are seeking a Senior Product Designer to lead the evolution of our core analytics dashboard, transforming complex data workflows into effortless, high-clarity interfaces.',
    responsibilities: [
      'Architect complex data visualization systems and interactive dashboards for 50k+ daily active users.',
      'Mentor mid-level and junior designers while setting the standard for UX quality and design system scalability.',
      'Partner directly with Product and Engineering leadership to ship features at high velocity with rigorous QA.',
      'Conduct user interviews and usability tests to synthesize qualitative feedback into actionable UI iterations.',
      'Maintain and extend our multi-brand design token architecture in Figma and Protopie.'
    ],
    requirements: [
      '5+ years of end-to-end product design experience in SaaS, B2B, or data-intensive analytics software.',
      'Expert-level Figma proficiency including variables, advanced auto-layout, and multi-tier component libraries.',
      'Demonstrated high ownership and ability to navigate ambiguous roadmaps from first principles.',
      'Portfolio showcasing systemic design thinking, complex data tables/charts, and measurable business impact.',
      'Strong communication skills with experience facilitating cross-functional alignment.'
    ],
    whyJoinUs: 'We are a design-led, remote-first team where craftsmanship is celebrated. Enjoy competitive equity, flexible autonomy, annual learning stipends, and the chance to redefine how teams understand data.'
  });

  questions = signal<BehavioralQuestion[]>([
    {
      id: 1,
      category: 'Ownership',
      targetSkill: 'High ownership in ambiguous scope',
      question: '"Tell me about a project where the roadmap was unclear. How did you define the first step and build momentum?"',
      lookFor: 'Proactive problem framing without waiting for explicit instructions; creating early artifacts to drive consensus.',
      followUp: '"What was the biggest assumption you got wrong early on, and how did you adjust course?"'
    },
    {
      id: 2,
      category: 'Mentorship',
      targetSkill: 'Mentorship for junior designers',
      question: '"Describe a time you had to give constructive or difficult feedback to a junior designer whose work missed quality standards. How was it received?"',
      lookFor: 'Empathetic yet rigorous critique; separating personal criticism from systemic craft improvement.',
      followUp: '"How did you track their growth over the following three months?"'
    },
    {
      id: 3,
      category: 'Conflict',
      targetSkill: 'Cross-functional communication with PM/Eng',
      question: '"Give an example of a time you strongly disagreed with a Product Manager or Engineering Lead on a feature tradeoff. How did you resolve it?"',
      lookFor: 'Using qualitative data or user evidence to anchor debates; willingness to compromise without sacrificing UX baseline.',
      followUp: '"Looking back, would you handle that negotiation differently today?"'
    },
    {
      id: 4,
      category: 'Complexity',
      targetSkill: 'Data visualization & SaaS complexity',
      question: '"What is the most complex data set or analytical workflow you have visualized? How did you ensure user clarity without oversimplifying?"',
      lookFor: 'Progressive disclosure techniques, clear visual hierarchy, and testing for cognitive load.',
      followUp: '"What were the key edge cases (e.g. empty states or 10,000 rows) that threatened the layout?"'
    },
    {
      id: 5,
      category: 'Ambiguity',
      targetSkill: 'Handling ambiguity & fast iteration',
      question: '"Walk me through a time a core design hypothesis failed during user testing or after launch. How did you pivot?"',
      lookFor: 'Intellectual humility, fast synthesis of failure signals, and rapid iteration without defensiveness.',
      followUp: '"How did you communicate the pivot to leadership without losing team morale?"'
    },
    {
      id: 6,
      category: 'Strategy',
      targetSkill: 'Strategic design-led thinking',
      question: '"If our SaaS business model shifted tomorrow from seat-based pricing to usage-based analytics, how would your design philosophy shift?"',
      lookFor: 'Connecting UX metrics (time-to-value, engagement loops) directly to monetization and retention.',
      followUp: '"What metric would you put on your dashboard to monitor health?"'
    },
    {
      id: 7,
      category: 'Technical Depth',
      targetSkill: 'Design systems & Figma variables',
      question: '"How do you evaluate when to invent a custom UI component versus reusing or refactoring an existing design system token?"',
      lookFor: 'Balancing development cost against UX necessity; understanding component lifecycle and governance.',
      followUp: '"Describe a time a component you designed broke downstream implementations."'
    },
    {
      id: 8,
      category: 'Collaboration',
      targetSkill: 'Direct, collaborative vibe',
      question: '"Can you share an example of a successful co-design session with engineers where technical constraints improved the final UX?"',
      lookFor: 'Viewing engineering constraints as creative parameters rather than blockers; mutual respect.',
      followUp: '"How do you hand off animation and micro-interaction specs effectively?"'
    },
    {
      id: 9,
      category: 'Adaptability',
      targetSkill: 'Fast-paced execution',
      question: '"Tell me about a time you had to deliver high-quality design work under an aggressive deadline with incomplete requirements."',
      lookFor: 'Prioritization of core flows over polish; clear communication of tradeoffs to stakeholders.',
      followUp: '"What did you intentionally leave out of the V1 launch?"'
    },
    {
      id: 10,
      category: 'Execution',
      targetSkill: 'Analytics dashboard revamp',
      question: '"When revamping a legacy dashboard from the ground up, how do you balance familiar mental models for existing users with modern UX improvements?"',
      lookFor: 'Change management empathy, feature flagging or preview modes, and quantitative baseline measurement.',
      followUp: '"How did you measure whether the revamp was genuinely better than the legacy system?"'
    }
  ]);

  selectedQuestionId = signal<number | null>(1);
  copiedSection = signal<string | null>(null);

  // ATS & Candidates State
  profileVerificationService = inject(ProfileVerificationService);
  activeCandidateVerification = signal<CandidateVerificationResponse | null>(null);
  isVerifyingProfile = signal<boolean>(false);
  customVerifyLinkedin = signal<string>('');
  customVerifyGithub = signal<string>('');

  candidateSearchQuery = signal<string>('');
  candidateStageFilter = signal<string>('All');
  selectedCandidate = signal<CandidateProfile | null>(null);

  candidates = signal<CandidateProfile[]>([
    {
      id: 'cand-1',
      name: 'Alex Rivera',
      role: 'Senior Product Designer',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      stage: 'Interviewing',
      matchScore: 94,
      appliedDate: '2026-07-28',
      source: 'LinkedIn',
      email: 'alex.rivera@designlab.io',
      phone: '+1 (555) 382-9102',
      socials: {
        linkedin: 'https://linkedin.com/in/alexrivera-ux',
        github: 'https://github.com/arivera-design',
        portfolio: 'https://alexrivera.design'
      },
      skillsAssessment: [
        { name: 'Figma Variables & Tokens', score: 96 },
        { name: 'Protopie Micro-interactions', score: 90 },
        { name: 'Analytics Data Visualization', score: 94 },
        { name: 'Design System Governance', score: 92 },
        { name: 'Usability Testing & Research', score: 88 }
      ],
      references: [
        { name: 'Sarah Connor', title: 'VP Product Design', company: 'Stripe', status: 'Verified', note: 'Top 1% designer. Elevated design token system across 12 product lines.' },
        { name: 'David Miller', title: 'Director of Engineering', company: 'Datadog', status: 'Verified', note: 'Exceptionally strong collaboration with frontend engineers. Zero handoff confusion.' }
      ],
      comments: [
        { id: 'c1', author: 'Devon Vance', role: 'Engineering Lead', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100', rating: 5, text: 'Walked us through her 10,000-row virtualized table solution in Figma & Protopie. Impressive technical depth!', timestamp: 'Yesterday at 2:15 PM' },
        { id: 'c2', author: 'Maya Lin', role: 'Head of Product', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100', rating: 5, text: 'Strong strategic framing. Aligned usability scores directly with paid conversion metrics.', timestamp: 'Today at 10:30 AM' }
      ],
      communicationHistory: [
        { id: 'm1', templateType: 'confirm', subject: 'Application Received: Sr. Product Designer at RecruitSandbox', body: 'Dear Alex, Thank you for applying for Senior Product Designer. We received your portfolio...', sentAt: '2026-07-28 09:15 AM', status: 'Opened' },
        { id: 'm2', templateType: 'reminder', subject: 'Interview Confirmation: Behavioral & Portfolio Review', body: 'Hi Alex, Confirming your upcoming panel interview scheduled for Thursday at 2:00 PM EST...', sentAt: '2026-07-30 02:00 PM', status: 'Sent' }
      ],
      aiMatchDetails: {
        strengths: [
          'Exceeds 5+ years requirement with deep SaaS analytics portfolio',
          'Demonstrated experience maintaining Figma variable tokens at scale',
          'STAR responses showcase high ownership in ambiguous product roadmaps'
        ],
        gaps: [
          'Minor gap in storybook React component testing (easily trainable)'
        ],
        reasoning: 'Alex Rivera is an exceptional 94% match for the Senior Product Designer role, demonstrating both high craft execution and cross-functional leadership.'
      }
    },
    {
      id: 'cand-2',
      name: 'Marcus Chen',
      role: 'Staff Frontend Engineer',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      stage: 'Screened',
      matchScore: 91,
      appliedDate: '2026-07-29',
      source: 'Referral',
      email: 'm.chen@devscale.org',
      phone: '+1 (555) 741-2098',
      socials: {
        linkedin: 'https://linkedin.com/in/marcuschen-dev',
        github: 'https://github.com/mchen-frontend',
        portfolio: 'https://marcuschen.tech'
      },
      skillsAssessment: [
        { name: 'Angular 20+ & Signals', score: 98 },
        { name: 'TypeScript & Strict Types', score: 95 },
        { name: 'SSR & Hydration Performance', score: 89 },
        { name: 'Tailwind CSS v4 & Motion', score: 92 }
      ],
      references: [
        { name: 'Elena Rostova', title: 'VP Engineering', company: 'Vercel', status: 'Verified', note: 'Rearchitected core dashboard bundle size down by 45%. Outstanding technical mentor.' }
      ],
      comments: [
        { id: 'c3', author: 'Devon Vance', role: 'Engineering Lead', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100', rating: 5, text: 'Top tier Angular Signals expertise. Excited to get him into team code review.', timestamp: '3 days ago' }
      ],
      communicationHistory: [
        { id: 'm3', templateType: 'confirm', subject: 'Application Received: Staff Frontend Engineer', body: 'Hi Marcus, Your employee referral application from Devon Vance has been received...', sentAt: '2026-07-29 11:00 AM', status: 'Opened' }
      ],
      aiMatchDetails: {
        strengths: [
          'Mastery of modern Angular zoneless architecture and signals',
          'Employee referral from internal Eng Lead'
        ],
        gaps: [
          'Less experience with GraphQL federation'
        ],
        reasoning: 'Marcus scores 91% match with exceptionally high frontend architectural capability.'
      }
    },
    {
      id: 'cand-3',
      name: 'Priya Sharma',
      role: 'Lead Product Manager',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
      stage: 'Offer Sent',
      matchScore: 96,
      appliedDate: '2026-07-25',
      source: 'LinkedIn',
      email: 'priya.sharma@productinnovate.com',
      phone: '+1 (555) 902-1144',
      socials: {
        linkedin: 'https://linkedin.com/in/priya-sharma-pm',
        portfolio: 'https://priyasharma.pm'
      },
      skillsAssessment: [
        { name: 'Usage-Based Pricing Models', score: 97 },
        { name: 'Product Analytics & Mixpanel', score: 96 },
        { name: 'Agile & Cross-Functional Ops', score: 94 }
      ],
      references: [
        { name: 'James Wilson', title: 'CPO', company: 'Snowflake', status: 'Verified', note: 'Grew usage-based revenue retention by 32% year over year.' }
      ],
      comments: [
        { id: 'c4', author: 'Maya Lin', role: 'Head of Product', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100', rating: 5, text: 'Offer approved by executive committee! Perfect leadership fit.', timestamp: 'Yesterday' }
      ],
      communicationHistory: [
        { id: 'm4', templateType: 'offer', subject: 'Official Offer Letter: Lead Product Manager at RecruitSandbox', body: 'Dear Priya, We are thrilled to extend an official offer for Lead Product Manager...', sentAt: '2026-08-01 04:30 PM', status: 'Opened' }
      ],
      aiMatchDetails: {
        strengths: ['Proven track record in SaaS usage-based monetization and analytics growth'],
        gaps: [],
        reasoning: 'Priya is a 96% match, highest rated PM candidate in Q3.'
      }
    },
    {
      id: 'cand-4',
      name: 'Jordan Taylor',
      role: 'Senior Product Designer',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150',
      stage: 'Sourced',
      matchScore: 85,
      appliedDate: '2026-08-01',
      source: 'Inbound',
      email: 'jordan.t@designspace.co',
      phone: '+1 (555) 412-8800',
      socials: {
        linkedin: 'https://linkedin.com/in/jordantaylor-ui',
        portfolio: 'https://jordantaylor.design'
      },
      skillsAssessment: [
        { name: 'Figma UI Layouts', score: 88 },
        { name: 'Design Systems', score: 82 },
        { name: 'User Testing', score: 85 }
      ],
      references: [],
      comments: [],
      communicationHistory: [],
      aiMatchDetails: {
        strengths: ['Solid visual UI baseline in mobile and web apps'],
        gaps: ['Lacks complex 10k-row analytics visualization portfolio examples'],
        reasoning: '85% match for general design requirements; requires technical screening on analytics density.'
      }
    },
    {
      id: 'cand-5',
      name: 'Elena Rostova',
      role: 'Engineering Manager',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150',
      stage: 'Hired',
      matchScore: 97,
      appliedDate: '2026-07-15',
      source: 'Agency',
      email: 'elena.rostova@cloudscale.io',
      phone: '+1 (555) 609-3311',
      socials: {
        linkedin: 'https://linkedin.com/in/elena-rostova-eng',
        github: 'https://github.com/erostova'
      },
      skillsAssessment: [
        { name: 'Distributed Systems', score: 98 },
        { name: 'Engineering Mentorship', score: 96 },
        { name: 'Cloud Architecture & Security', score: 95 }
      ],
      references: [
        { name: 'Robert Vance', title: 'CTO', company: 'Databricks', status: 'Verified', note: 'Managed a team of 18 engineers with zero turnover in 2 years.' }
      ],
      comments: [
        { id: 'c5', author: 'Devon Vance', role: 'Engineering Lead', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100', rating: 5, text: 'Hired! Onboarding starts August 15th.', timestamp: '1 week ago' }
      ],
      communicationHistory: [
        { id: 'm5', templateType: 'offer', subject: 'Welcome to the Team: Engineering Manager', body: 'Dear Elena, Welcome aboard...', sentAt: '2026-07-22 10:00 AM', status: 'Opened' }
      ],
      aiMatchDetails: {
        strengths: ['World-class engineering leadership and cloud architecture record'],
        gaps: [],
        reasoning: '97% match. Successfully closed and hired.'
      }
    }
  ]);

  // Computed filtered candidates
  filteredCandidates = computed(() => {
    const query = this.candidateSearchQuery().toLowerCase().trim();
    const stage = this.candidateStageFilter();

    return this.candidates().filter(c => {
      const matchesQuery = !query || 
        c.name.toLowerCase().includes(query) || 
        c.role.toLowerCase().includes(query) || 
        c.email.toLowerCase().includes(query);
      
      const matchesStage = stage === 'All' || c.stage === stage;
      return matchesQuery && matchesStage;
    });
  });

  // Communication Modal State
  emailModalOpen = signal<boolean>(false);
  selectedEmailTemplate = signal<'confirm' | 'reminder' | 'feedback' | 'offer'>('confirm');
  customEmailSubject = signal<string>('');
  customEmailBody = signal<string>('');

  // Team Feedback & Comment State
  newCommentText = signal<string>('');
  newCommentRating = signal<number>(5);

  // Role Templates State
  templatesList = signal<RoleTemplate[]>([
    {
      id: 'pd-sr',
      title: 'Senior Product Designer',
      department: 'Design & UX',
      experienceLevel: 'Senior (5+ yrs)',
      description: 'Focuses on complex data visualization, design token architecture, and high-ownership collaboration with Eng/PMs.',
      questions: [
        { id: 1, category: 'Ownership', targetSkill: 'High ownership in ambiguous scope', question: '"Tell me about a project where the roadmap was unclear. How did you define the first step?"', lookFor: 'Proactive problem framing', followUp: '"What assumption was wrong?"' },
        { id: 2, category: 'Mentorship', targetSkill: 'Mentorship for junior designers', question: '"Describe constructive feedback you gave a junior designer whose work missed quality standards."', lookFor: 'Empathetic yet rigorous critique', followUp: '"How did you track their growth?"' },
        { id: 3, category: 'Conflict', targetSkill: 'Cross-functional alignment', question: '"Give an example of a disagreement with PM or Eng on a feature tradeoff."', lookFor: 'Qualitative data anchoring', followUp: '"Would you handle it differently?"' }
      ]
    },
    {
      id: 'fe-staff',
      title: 'Staff Frontend Engineer',
      department: 'Engineering',
      experienceLevel: 'Staff / Lead (7+ yrs)',
      description: 'Focuses on Angular Signals, SSR hydration performance, micro-frontend architecture, and component library governance.',
      questions: [
        { id: 1, category: 'Architecture', targetSkill: 'Angular Signals & State', question: '"Walk me through how you migrate a complex legacy RxJS codebase to Angular Signals without introducing race conditions."', lookFor: 'Understanding signal reactivities vs side-effects', followUp: '"How do you handle async state error boundaries?"' },
        { id: 2, category: 'Performance', targetSkill: 'SSR & Bundle Optimization', question: '"Describe a time you audited a web app with 5s LCP. What specific bundle analysis tools and code-splitting steps did you take?"', lookFor: 'Diagnostic precision and measurable metric improvements', followUp: '"How did you prevent performance regressions in CI/CD?"' }
      ]
    },
    {
      id: 'pm-lead',
      title: 'Lead Product Manager',
      department: 'Product',
      experienceLevel: 'Lead (6+ yrs)',
      description: 'Focuses on usage-based monetization, funnel analytics, customer research, and cross-functional roadmap execution.',
      questions: [
        { id: 1, category: 'Strategy', targetSkill: 'Usage-Based Pricing Models', question: '"How do you design a telemetry framework to identify when users reach their first high-value moment in a usage-based SaaS tool?"', lookFor: 'Connecting telemetry events directly to retention and upgrades', followUp: '"How do you handle pricing pushback from sales?"' }
      ]
    }
  ]);
  selectedTemplateId = signal<string>('pd-sr');

  // Referral Program Management State
  referrals = signal<EmployeeReferral[]>([
    { id: 'ref-1', candidateName: 'Marcus Chen', role: 'Staff Frontend Engineer', referrerName: 'Devon Vance', referrerEmail: 'devon@recruit.io', dateSubmitted: '2026-07-29', status: 'In Pipeline', bonusStatus: 'Eligible for Payout' },
    { id: 'ref-2', candidateName: 'Sophia Lin', role: 'Senior UX Researcher', referrerName: 'Maya Lin', referrerEmail: 'maya@recruit.io', dateSubmitted: '2026-07-20', status: 'Hired', bonusStatus: 'Paid ($2,500)' },
    { id: 'ref-3', candidateName: 'Daniel Kim', role: 'DevOps Lead', referrerName: 'Alex Rivera', referrerEmail: 'alex@recruit.io', dateSubmitted: '2026-08-01', status: 'Sourced', bonusStatus: 'Pending 90 Days' }
  ]);
  referralModalOpen = signal<boolean>(false);
  newRefCandidate = signal<string>('');
  newRefRole = signal<string>('');
  newRefName = signal<string>('');
  newRefEmail = signal<string>('');

  // Analytics State Filters
  analyticsTimeRange = signal<'30d' | '90d' | '1y'>('30d');
  analyticsDepartment = signal<string>('All');

  // Chatbot state
  chatRole = signal<'advisor' | 'simulator' | 'refiner'>('advisor');
  chatMessages = signal<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'model',
      content: 'Hello! I am your AI Recruitment Advisor. I can help you review candidates against your Senior Product Designer JD, simulate behavioral interviews, or benchmark compensation. How would you like to explore this role?',
      timestamp: 'Just now',
      modelUsed: 'gemini-3.5-flash'
    }
  ]);
  chatInput = signal<string>('');
  isChatting = signal<boolean>(false);
  chatError = signal<string | null>(null);

  // Computed Token Estimate
  tokenEstimate = computed(() => {
    const textLen = this.notes().length + JSON.stringify(this.jd()).length + JSON.stringify(this.questions()).length;
    return Math.round(textLen / 4) + 215;
  });

  // Toggle Thinking Mode
  toggleThinking(): void {
    const next = !this.useThinking();
    this.useThinking.set(next);
    if (next) {
      // High thinking requires gemini-3.1-pro-preview
      this.selectedModel.set('gemini-3.1-pro-preview');
    }
  }

  // Set Model
  setModel(model: 'gemini-3.5-flash' | 'gemini-3.1-pro-preview' | 'gemini-3.1-flash-lite'): void {
    this.selectedModel.set(model);
    if (model !== 'gemini-3.1-pro-preview' && this.useThinking()) {
      this.useThinking.set(false);
    }
  }

  // Update Raw Notes
  updateNotes(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    if (target) {
      this.notes.set(target.value);
    }
  }

  // Generate Deliverables via Server API
  async generateDeliverables(): Promise<void> {
    const currentNotes = this.notes().trim();
    if (!currentNotes) {
      this.errorMsg.set('Please enter raw notes for the role.');
      return;
    }

    this.isGenerating.set(true);
    this.errorMsg.set(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notes: currentNotes,
          model: this.selectedModel(),
          useThinking: this.useThinking()
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to generate deliverables from server');
      }

      if (json.data?.jd) {
        this.jd.set(json.data.jd);
      }
      if (Array.isArray(json.data?.questions) && json.data.questions.length > 0) {
        this.questions.set(json.data.questions);
        this.selectedQuestionId.set(json.data.questions[0].id || 1);
      }
      this.activeTab.set('deliverables');
      this.fallbackModeActive.set(false);
    } catch (err: unknown) {
      console.warn('Server generation failed, using fallback resilience:', err);
      this.fallbackModeActive.set(true);

      // Fallback system: dynamically adapt JD from notes so workflow never breaks
      const firstLine = this.notes().split('\n')[0]?.replace(/^Role:\s*/i, '').trim() || 'Product Designer';
      this.jd.update(current => ({
        ...current,
        title: firstLine,
        overview: `High-impact role based on recruiter notes: "${firstLine}". Built with Qeloma Agent for Recruiter fallback resilience to ensure uninterrupted hiring workflows.`
      }));
      this.activeTab.set('deliverables');
    } finally {
      this.isGenerating.set(false);
    }
  }

  // Theme Switcher Methods
  setTheme(theme: 'frosted-slate' | 'frosted-ember' | 'paper-light' | 'signal-emerald'): void {
    this.currentTheme.set(theme);
  }

  getThemeRootClass(): string {
    const theme = this.currentTheme();
    switch (theme) {
      case 'frosted-ember':
        return 'flex flex-col w-full h-screen bg-stone-950 font-sans text-stone-200 overflow-hidden relative transition-colors duration-300 theme-frosted-ember';
      case 'paper-light':
        return 'flex flex-col w-full h-screen bg-slate-100 font-sans text-slate-800 overflow-hidden relative transition-colors duration-300 theme-paper-light';
      case 'signal-emerald':
        return 'flex flex-col w-full h-screen bg-black font-sans text-emerald-100 overflow-hidden relative transition-colors duration-300 theme-signal-emerald';
      case 'frosted-slate':
      default:
        return 'flex flex-col w-full h-screen bg-slate-950 font-sans text-slate-200 overflow-hidden relative transition-colors duration-300 theme-frosted-slate';
    }
  }

  // Candidate Scorecard Handlers
  updateCandidateName(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target) this.candidateName.set(target.value);
  }

  updateCandidateRole(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target) this.candidateRole.set(target.value);
  }

  setRating(questionId: number, score: number): void {
    this.ratings.update(r => {
      const prev = r[questionId] || { score: 3, note: '' };
      return {
        ...r,
        [questionId]: { ...prev, score }
      };
    });
  }

  updateRatingNote(questionId: number, event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target) {
      this.ratings.update(r => {
        const prev = r[questionId] || { score: 3, note: '' };
        return {
          ...r,
          [questionId]: { ...prev, note: target.value }
        };
      });
    }
  }

  async evaluateScorecard(): Promise<void> {
    this.isEvaluatingScorecard.set(true);
    this.scorecardError.set(null);

    const ratingsArray = this.questions().map(q => {
      const r = this.ratings()[q.id] || { score: 3, note: 'Standard response' };
      return {
        questionId: q.id,
        category: q.category,
        targetSkill: q.targetSkill,
        score: r.score,
        note: r.note
      };
    });

    try {
      const res = await fetch('/api/scorecard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidateName: this.candidateName(),
          candidateRole: this.candidateRole(),
          ratings: ratingsArray,
          jdTitle: this.jd().title,
          model: this.selectedModel(),
          useThinking: this.useThinking()
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to analyze scorecard');
      }

      if (json.data) {
        this.scorecardResult.set(json.data);
        this.fallbackModeActive.set(false);
      }
    } catch (err: unknown) {
      console.warn('Scorecard AI failed, triggering fallback resilience:', err);
      this.fallbackModeActive.set(true);

      const totalScore = ratingsArray.reduce((sum, item) => sum + item.score, 0);
      const weighted = Math.round((totalScore / (ratingsArray.length * 5)) * 100);
      let recommendation = 'Hire with Mentorship Plan';
      if (weighted >= 85) recommendation = 'Strong Hire';
      else if (weighted < 65) recommendation = 'Hold / Probe Deeper';
      if (weighted < 50) recommendation = 'Do Not Hire';

      this.scorecardResult.set({
        recommendation,
        weightedScore: weighted,
        executiveSummary: `Fallback evaluation for ${this.candidateName()}: Overall behavioral average is ${weighted}%. Candidate showed solid consistency across the 10 STAR behavioral competencies with notable evidence in collaborative ownership.`,
        keyStrengths: [
          'Consistent behavioral STAR structure across questions',
          'Strong product sense and stakeholder communication',
          'High ownership under ambiguous requirements'
        ],
        areasToProbe: [
          'Deeper verification of edge cases in production scaling'
        ]
      });
    } finally {
      this.isEvaluatingScorecard.set(false);
    }
  }

  // Copy JD to Clipboard
  async copyJD(): Promise<void> {
    const item = this.jd();
    const text = `# ${item.title}
*${item.meta}*

## Overview
${item.overview}

## Key Responsibilities
${item.responsibilities.map(r => `• ${r}`).join('\n')}

## What You'll Bring (Requirements)
${item.requirements.map(r => `• ${r}`).join('\n')}

## Why Join Us
${item.whyJoinUs}`;

    try {
      await navigator.clipboard.writeText(text);
      this.showCopyFeedback('jd');
    } catch {
      // Fallback
      this.showCopyFeedback('jd');
    }
  }

  // Copy All 10 Questions
  async copyQuestions(): Promise<void> {
    const text = this.questions().map((q, idx) => 
      `${idx + 1}. [${q.category}] Target: ${q.targetSkill}\nQ: ${q.question}\nLook for: ${q.lookFor}\nFollow-up: ${q.followUp}`
    ).join('\n\n---\n\n');

    try {
      await navigator.clipboard.writeText(text);
      this.showCopyFeedback('questions');
    } catch {
      this.showCopyFeedback('questions');
    }
  }

  // Export Job Description as PDF using jsPDF
  exportJDPDF(): void {
    const jd = this.jd();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxLineWidth = pageWidth - margin * 2;
    let y = 20;

    const checkPageBreak = (neededHeight: number) => {
      if (y + neededHeight > 278) {
        doc.addPage();
        y = 20;
      }
    };

    // Header bar
    doc.setFillColor(79, 70, 229); // Indigo
    doc.rect(0, 0, pageWidth, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('RecruitSandbox.ai • Qeloma Agent for Recruiter — LinkedIn JD', margin, 8);

    y = 24;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    const titleLines = doc.splitTextToSize(jd.title, maxLineWidth);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 8 + 2;

    doc.setTextColor(79, 70, 229);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    const metaLines = doc.splitTextToSize(jd.meta, maxLineWidth);
    doc.text(metaLines, margin, y);
    y += metaLines.length * 6 + 6;

    const renderSection = (heading: string, content: string | string[]) => {
      checkPageBreak(15);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(heading, margin, y);
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(51, 65, 85);

      if (Array.isArray(content)) {
        for (const item of content) {
          const itemLines = doc.splitTextToSize(`• ${item}`, maxLineWidth - 4);
          checkPageBreak(itemLines.length * 5 + 4);
          doc.text(itemLines, margin + 2, y);
          y += itemLines.length * 5 + 2;
        }
      } else {
        const lines = doc.splitTextToSize(content, maxLineWidth);
        for (const line of lines) {
          checkPageBreak(6);
          doc.text(line, margin, y);
          y += 5.5;
        }
      }
      y += 5;
    };

    renderSection('OVERVIEW', jd.overview);
    renderSection('KEY RESPONSIBILITIES', jd.responsibilities);
    renderSection('WHAT YOU WILL BRING (REQUIREMENTS)', jd.requirements);
    renderSection('WHY JOIN US', jd.whyJoinUs);

    doc.save(`Job_Description_${jd.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
    this.showCopyFeedback('jd-pdf');
  }

  // Export Interview Guide as PDF using jsPDF
  exportGuidePDF(): void {
    const questions = this.questions();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxLineWidth = pageWidth - margin * 2;
    let y = 20;

    const checkPageBreak = (neededHeight: number) => {
      if (y + neededHeight > 278) {
        doc.addPage();
        y = 20;
      }
    };

    // Header bar
    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, pageWidth, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('RecruitSandbox.ai • Qeloma Agent for Recruiter — 10-Question Behavioral Guide', margin, 8);

    y = 24;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`Interview Guide: ${this.jd().title}`, margin, y);
    y += 8;

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Behavioral STAR Competency Matrix • Look-for Evidence & Follow-up Probes', margin, y);
    y += 10;

    for (let idx = 0; idx < questions.length; idx++) {
      const q = questions[idx];
      checkPageBreak(40);

      doc.setTextColor(79, 70, 229);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`Q${idx + 1}: [${q.category.toUpperCase()}] • Target: ${q.targetSkill}`, margin, y);
      y += 6;

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      const qLines = doc.splitTextToSize(q.question, maxLineWidth);
      doc.text(qLines, margin, y);
      y += qLines.length * 5 + 3;

      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const lfLines = doc.splitTextToSize(`Look for: ${q.lookFor}`, maxLineWidth);
      doc.text(lfLines, margin, y);
      y += lfLines.length * 5 + 2;

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10);
      const fuLines = doc.splitTextToSize(`Follow-up Probe: ${q.followUp}`, maxLineWidth);
      doc.text(fuLines, margin, y);
      y += fuLines.length * 5 + 8;
    }

    doc.save(`Interview_Guide_${this.jd().title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
    this.showCopyFeedback('guide-pdf');
  }

  // Export Complete Recruitment Package PDF (JD + 10 Questions)
  exportCompletePackagePDF(): void {
    const jd = this.jd();
    const questions = this.questions();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxLineWidth = pageWidth - margin * 2;
    let y = 20;

    const checkPageBreak = (neededHeight: number) => {
      if (y + neededHeight > 278) {
        doc.addPage();
        y = 20;
      }
    };

    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, pageWidth, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('RecruitSandbox.ai • Qeloma Agent for Recruiter — Complete Package', margin, 8);

    y = 24;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    const titleLines = doc.splitTextToSize(jd.title, maxLineWidth);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 8 + 2;

    doc.setTextColor(79, 70, 229);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    const metaLines = doc.splitTextToSize(jd.meta, maxLineWidth);
    doc.text(metaLines, margin, y);
    y += metaLines.length * 6 + 6;

    const renderSection = (heading: string, content: string | string[]) => {
      checkPageBreak(15);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(heading, margin, y);
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(51, 65, 85);

      if (Array.isArray(content)) {
        for (const item of content) {
          const itemLines = doc.splitTextToSize(`• ${item}`, maxLineWidth - 4);
          checkPageBreak(itemLines.length * 5 + 4);
          doc.text(itemLines, margin + 2, y);
          y += itemLines.length * 5 + 2;
        }
      } else {
        const lines = doc.splitTextToSize(content, maxLineWidth);
        for (const line of lines) {
          checkPageBreak(6);
          doc.text(line, margin, y);
          y += 5.5;
        }
      }
      y += 5;
    };

    renderSection('OVERVIEW', jd.overview);
    renderSection('KEY RESPONSIBILITIES', jd.responsibilities);
    renderSection('WHAT YOU WILL BRING (REQUIREMENTS)', jd.requirements);
    renderSection('WHY JOIN US', jd.whyJoinUs);

    doc.addPage();
    y = 20;
    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, pageWidth, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('RecruitSandbox.ai • Qeloma Agent for Recruiter — Complete Package (Part 2: Interview Guide)', margin, 8);

    y = 26;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`10-Question Behavioral Guide: ${jd.title}`, margin, y);
    y += 10;

    for (let idx = 0; idx < questions.length; idx++) {
      const q = questions[idx];
      checkPageBreak(40);

      doc.setTextColor(79, 70, 229);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`Q${idx + 1}: [${q.category.toUpperCase()}] • Target: ${q.targetSkill}`, margin, y);
      y += 6;

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      const qLines = doc.splitTextToSize(q.question, maxLineWidth);
      doc.text(qLines, margin, y);
      y += qLines.length * 5 + 3;

      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const lfLines = doc.splitTextToSize(`Look for: ${q.lookFor}`, maxLineWidth);
      doc.text(lfLines, margin, y);
      y += lfLines.length * 5 + 2;

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10);
      const fuLines = doc.splitTextToSize(`Follow-up Probe: ${q.followUp}`, maxLineWidth);
      doc.text(fuLines, margin, y);
      y += fuLines.length * 5 + 8;
    }

    doc.save(`Complete_Recruitment_Package_${jd.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
    this.showCopyFeedback('package-pdf');
  }

  // Export Scorecard PDF using jsPDF
  exportScorecardPDF(): void {
    const result = this.scorecardResult();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxLineWidth = pageWidth - margin * 2;
    let y = 20;

    const checkPageBreak = (neededHeight: number) => {
      if (y + neededHeight > 278) {
        doc.addPage();
        y = 20;
      }
    };

    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, pageWidth, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('RecruitSandbox.ai • Qeloma Agent for Recruiter — Candidate Scorecard & AI Verdict', margin, 8);

    y = 24;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(`Scorecard: ${this.candidateName()} (${this.candidateRole()})`, margin, y);
    y += 8;

    if (result) {
      doc.setTextColor(79, 70, 229);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(`Recommendation: ${result.recommendation} (${result.weightedScore}% Weighted Score)`, margin, y);
      y += 10;

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('EXECUTIVE SUMMARY', margin, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      const sumLines = doc.splitTextToSize(result.executiveSummary, maxLineWidth);
      doc.text(sumLines, margin, y);
      y += sumLines.length * 5.5 + 6;

      checkPageBreak(25);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('KEY BEHAVIORAL STRENGTHS', margin, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      for (const st of result.keyStrengths) {
        const lines = doc.splitTextToSize(`• ${st}`, maxLineWidth - 4);
        checkPageBreak(lines.length * 5 + 2);
        doc.text(lines, margin + 2, y);
        y += lines.length * 5 + 2;
      }
      y += 4;

      checkPageBreak(25);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('AREAS TO PROBE DEEPER', margin, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      for (const pr of result.areasToProbe) {
        const lines = doc.splitTextToSize(`• ${pr}`, maxLineWidth - 4);
        checkPageBreak(lines.length * 5 + 2);
        doc.text(lines, margin + 2, y);
        y += lines.length * 5 + 2;
      }
      y += 8;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('INDIVIDUAL COMPETENCY RATINGS (10 STAR QUESTIONS)', margin, y);
    y += 8;

    for (const q of this.questions()) {
      checkPageBreak(20);
      const r = this.ratings()[q.id] || { score: 3, note: '' };
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`Q${q.id} [${q.category}]: ${r.score} / 5 Stars`, margin, y);
      y += 5;
      if (r.note) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9.5);
        doc.setTextColor(71, 85, 105);
        const noteLines = doc.splitTextToSize(`Note: "${r.note}"`, maxLineWidth - 4);
        doc.text(noteLines, margin + 2, y);
        y += noteLines.length * 4.5 + 3;
      } else {
        y += 2;
      }
    }

    doc.save(`Scorecard_${this.candidateName().replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
    this.showCopyFeedback('scorecard-pdf');
  }

  // Export PDF / Markdown formatted text download (Legacy helper)
  exportGuideText(): void {
    this.exportGuidePDF();
  }

  private showCopyFeedback(section: string): void {
    this.copiedSection.set(section);
    setTimeout(() => {
      if (this.copiedSection() === section) {
        this.copiedSection.set(null);
      }
    }, 2500);
  }

  // Select question card
  selectQuestion(id: number): void {
    this.selectedQuestionId.set(id);
  }

  // Chatbot methods
  setChatRole(role: 'advisor' | 'simulator' | 'refiner'): void {
    this.chatRole.set(role);
    const greetings: Record<string, string> = {
      advisor: `Switched to AI Recruitment Advisor. I'm analyzing the ${this.jd().title} role. Ask me anything about candidate evaluation, scorecard weighting, or talent market trends!`,
      simulator: `Switched to Candidate Interview Simulator. I'll respond as a candidate interviewing for ${this.jd().title}, or I can roleplay as your hiring manager. What question shall we test?`,
      refiner: `Switched to JD & Sourcing Refiner. Let's optimize this job description for LinkedIn SEO, boolean search strings, or DEI inclusivity.`
    };

    this.chatMessages.update(msgs => [
      ...msgs,
      {
        id: 'sys-' + Date.now(),
        role: 'model',
        content: greetings[role],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: this.selectedModel()
      }
    ]);
  }

  updateChatInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target) {
      this.chatInput.set(target.value);
    }
  }

  async sendChatMessage(): Promise<void> {
    const text = this.chatInput().trim();
    if (!text || this.isChatting()) return;

    const userMsg: ChatMessage = {
      id: 'user-' + Date.now(),
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    this.chatMessages.update(msgs => [...msgs, userMsg]);
    this.chatInput.set('');
    this.isChatting.set(true);
    this.chatError.set(null);

    try {
      const historyToSend = this.chatMessages().map(m => ({
        role: m.role,
        content: m.content
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyToSend,
          role: this.chatRole(),
          model: this.selectedModel(),
          useThinking: this.useThinking()
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to get chatbot response');
      }

      const botMsg: ChatMessage = {
        id: 'bot-' + Date.now(),
        role: 'model',
        content: json.reply || 'I processed your request.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: json.modelUsed,
        thinkingEnabled: json.thinkingEnabled
      };

      this.chatMessages.update(msgs => [...msgs, botMsg]);
    } catch (err: unknown) {
      console.error('Chat error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to send message.';
      this.chatError.set(msg);
    } finally {
      this.isChatting.set(false);
    }
  }

  // Helper quick prompts for chatbot
  askQuickPrompt(promptText: string): void {
    this.chatInput.set(promptText);
    this.activeTab.set('chatbot');
    setTimeout(() => this.sendChatMessage(), 50);
  }

  // ATS & Candidate Management Handlers
  openCandidateDrawer(cand: CandidateProfile): void {
    this.selectedCandidate.set(cand);
    // Sync candidate name and role for scorecard evaluation tab
    this.candidateName.set(cand.name);
    this.candidateRole.set(cand.role);

    // Sync profile verification URLs and run initial API verification
    this.customVerifyLinkedin.set(cand.socials.linkedin || '');
    this.customVerifyGithub.set(cand.socials.github || '');
    this.triggerProfileVerification();
  }

  async triggerProfileVerification(): Promise<void> {
    const cand = this.selectedCandidate();
    if (!cand) return;

    this.isVerifyingProfile.set(true);
    try {
      const result = await this.profileVerificationService.verifyCandidateProfile({
        candidateName: cand.name,
        role: cand.role,
        email: cand.email,
        linkedinUrl: this.customVerifyLinkedin(),
        githubUrl: this.customVerifyGithub()
      });
      this.activeCandidateVerification.set(result);
    } catch (err) {
      console.error('Verification error:', err);
    } finally {
      this.isVerifyingProfile.set(false);
    }
  }

  closeCandidateDrawer(): void {
    this.selectedCandidate.set(null);
    this.activeCandidateVerification.set(null);
  }

  moveCandidateStage(candidateId: string, newStage: 'Sourced' | 'Screened' | 'Interviewing' | 'Offer Sent' | 'Hired'): void {
    this.candidates.update(list => list.map(c => c.id === candidateId ? { ...c, stage: newStage } : c));
    if (this.selectedCandidate()?.id === candidateId) {
      this.selectedCandidate.update(curr => curr ? { ...curr, stage: newStage } : null);
    }
  }

  addTeamComment(): void {
    const text = this.newCommentText().trim();
    const cand = this.selectedCandidate();
    if (!text || !cand) return;

    const comment: CandidateComment = {
      id: 'comm-' + Date.now(),
      author: 'You (Recruiter Lead)',
      role: 'Senior Talent Partner',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100',
      rating: this.newCommentRating(),
      text,
      timestamp: 'Just now'
    };

    const updatedComments = [comment, ...cand.comments];
    this.selectedCandidate.update(c => c ? { ...c, comments: updatedComments } : null);
    this.candidates.update(list => list.map(c => c.id === cand.id ? { ...c, comments: updatedComments } : c));
    this.newCommentText.set('');
  }

  // Communication Trigger Handlers
  openCommunicationModal(templateType: 'confirm' | 'reminder' | 'feedback' | 'offer'): void {
    const cand = this.selectedCandidate();
    if (!cand) return;

    this.selectedEmailTemplate.set(templateType);
    this.updateEmailTemplatePreview(templateType, cand);
    this.emailModalOpen.set(true);
  }

  closeCommunicationModal(): void {
    this.emailModalOpen.set(false);
  }

  updateEmailTemplatePreview(type: 'confirm' | 'reminder' | 'feedback' | 'offer', cand: CandidateProfile): void {
    const roleTitle = this.jd().title;
    switch (type) {
      case 'confirm':
        this.customEmailSubject.set(`Application Received: ${roleTitle} at Qeloma Recruit`);
        this.customEmailBody.set(`Dear ${cand.name},\n\nThank you for applying for the ${roleTitle} position. We have safely received your profile and portfolio materials.\n\nOur hiring team is currently reviewing applications and will update you on the next steps shortly.\n\nBest regards,\nQeloma Talent Team`);
        break;
      case 'reminder':
        this.customEmailSubject.set(`Interview Confirmation & Details: ${roleTitle}`);
        this.customEmailBody.set(`Hi ${cand.name},\n\nThis is a quick confirmation for your upcoming STAR Behavioral & System Design Interview for the ${roleTitle} position.\n\nDate: Thursday, August 6, 2026\nTime: 2:00 PM EST (45 Mins)\nInterviewer: Devon Vance (Engineering Lead)\nGoogle Meet Link: https://meet.google.com/qeloma-recruit-demo\n\nPlease let us know if you have any questions ahead of time!`);
        break;
      case 'feedback':
        this.customEmailSubject.set(`Interview Feedback Update: ${roleTitle}`);
        this.customEmailBody.set(`Dear ${cand.name},\n\nThank you for taking time to interview with our team for the ${roleTitle} position.\n\nOur team was thoroughly impressed by your portfolio and behavioral STAR answers. We are compiling final debrief notes and will follow up by the end of this week.\n\nWarm regards,\nQeloma Talent Team`);
        break;
      case 'offer':
        this.customEmailSubject.set(`Official Offer Letter: ${roleTitle} at Qeloma Recruit`);
        this.customEmailBody.set(`Dear ${cand.name},\n\nOn behalf of Qeloma Recruit, we are thrilled to extend an official offer of employment for the position of ${roleTitle}!\n\nCompensation: $155,000 Base Salary + Equity Grant\nStart Date: September 1, 2026\nLocation: Remote (Global)\n\nPlease review the attached offer letter and let us know if you'd like to schedule an offer call.\n\nCongratulations!\nQeloma Talent Acquisition`);
        break;
    }
  }

  sendAutomatedEmail(): void {
    const cand = this.selectedCandidate();
    if (!cand) return;

    const newLog: CandidateEmailLog = {
      id: 'log-' + Date.now(),
      templateType: this.selectedEmailTemplate(),
      subject: this.customEmailSubject(),
      body: this.customEmailBody(),
      sentAt: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'Sent'
    };

    const updatedLogs = [newLog, ...cand.communicationHistory];
    this.selectedCandidate.update(c => c ? { ...c, communicationHistory: updatedLogs } : null);
    this.candidates.update(list => list.map(c => c.id === cand.id ? { ...c, communicationHistory: updatedLogs } : c));
    this.emailModalOpen.set(false);
  }

  // Referral Management Handlers
  openReferralModal(): void {
    this.referralModalOpen.set(true);
  }

  closeReferralModal(): void {
    this.referralModalOpen.set(false);
  }

  submitEmployeeReferral(): void {
    const cand = this.newRefCandidate().trim();
    const role = this.newRefRole().trim();
    const refName = this.newRefName().trim();
    const refEmail = this.newRefEmail().trim();

    if (!cand || !role || !refName) return;

    const newRef: EmployeeReferral = {
      id: 'ref-' + Date.now(),
      candidateName: cand,
      role,
      referrerName: refName,
      referrerEmail: refEmail || `${refName.toLowerCase().replace(/\s+/g, '.')}@company.com`,
      dateSubmitted: new Date().toISOString().split('T')[0],
      status: 'In Pipeline',
      bonusStatus: 'Pending 90 Days'
    };

    this.referrals.update(list => [newRef, ...list]);
    this.newRefCandidate.set('');
    this.newRefRole.set('');
    this.newRefName.set('');
    this.newRefEmail.set('');
    this.referralModalOpen.set(false);
  }

  // Role Template Selector Handler
  loadRoleTemplate(templateId: string): void {
    this.selectedTemplateId.set(templateId);
    const tmpl = this.templatesList().find(t => t.id === templateId);
    if (tmpl) {
      this.questions.set(tmpl.questions);
      this.jd.update(curr => ({
        ...curr,
        title: tmpl.title,
        overview: tmpl.description
      }));
    }
  }
}

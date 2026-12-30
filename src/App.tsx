import { useRef, useState } from 'react';
import { Image } from './components/Image';
import { CopyEmail } from './components/CopyEmail';
import { SkyFlock } from './components/SkyFlock';
// import { ImgStack } from 'img-stacks';

type Page = 'home' | 'contact' | 'work';

const pages: Page[] = ['contact', 'work'];

const workProjects = [
  {
    title: 'Terrapin',
    src: 'terrapin/poster.webp',
    alt: 'Watch the Terrapin desktop and iOS demo',
    description:
      'Offline word processor for macOS, Windows, and iOS. Built with TypeScript, React, ProseMirror, Electron, Capacitor, and Swift.',
    href: '/terrapin/',
    linkText: 'Watch demo',
  },
  {
    title: 'Lanterns',
    src: 'img/lanterns.webp',
    alt: 'Lanterns puzzle board',
    description:
      'A logic puzzle game with lanterns and lighting effects. Rust engine compiled to WebAssembly, rendered with WebGL2.',
    href: 'https://lanterns.milesmahon.com',
    linkText: 'Play Lanterns',
  },
  {
    title: 'epilens',
    src: 'img/epilens.webp',
    alt: 'epilens electrode planner',
    description:
      'Three.js app for 3D visualization of brain imaging with Python/Flask and Rust/Tauri.',
    href: 'https://github.com/milesmahon/epilens',
    linkText: 'View on GitHub',
  },
];

export default function App() {
  const heroImage = useRef<HTMLImageElement>(null);
  const [currentPage, setCurrentPage] = useState<Page>(() =>
    typeof window !== 'undefined' && window.location.hash === '#work' ? 'work' : 'home',
  );

  const NavBar = () => (
    <nav className="pt-4 pb-8 flex items-center relative z-10">
      <button
        key="home"
        type="button"
        onClick={() => {
          if (window.location.hash === '#work') window.history.replaceState(null, '', '/');
          setCurrentPage('home');
        }}
        className="absolute left-0 md:left-4 flex items-center"
        aria-label="Miles Mahon home"
      >
        <img src="/img/wordmark.svg" alt="" width="64" height="64" />
      </button>
      <div className="ml-auto flex w-3/4 justify-center text-xs tracking-wide gap-8 md:m-auto md:w-auto md:text-base md:gap-12">
        {pages.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => page !== currentPage && setCurrentPage(page)}
            className={`text-zinc-400 hover:text-white transition-colors ${
              page === currentPage ? 'invisible pointer-events-none' : ''
            }`}
          >
            {page}
          </button>
        ))}
      </div>
    </nav>
  );

  if (currentPage === 'contact') {
    return (
      <div className="h-screen w-full bg-[#1f1f1f] text-white overflow-hidden flex flex-col p-8">
        <NavBar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center max-w-md">
            <h1 className="mb-8">Contact</h1>
            <div className="space-y-4 md:text-base text-xs">
              <p className="text-zinc-400 inline">Email: </p>
              <CopyEmail
                className="text-zinc-300 inline md:text-base text-xs"
                text="milesjmahon at gmail dot com"
                link="milesjmahon@gmail.com"
              />
              <p className="text-zinc-400">Seattle, WA</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (currentPage === 'work') {
    return (
      <div className="h-screen w-full bg-[#1f1f1f] text-white overflow-hidden flex flex-col p-8">
        <NavBar />
        <section
          aria-label="Projects"
          tabIndex={0}
          className="work-scroll -mx-8 min-h-0 flex-1 overflow-y-auto px-5 focus-visible:outline-offset-[-2px]"
        >
          <div
            className="mx-auto grid min-h-full w-full max-w-md grid-cols-1 content-start gap-12
            pb-8 text-sm md:text-base lg:max-w-[90rem] lg:grid-cols-3 lg:gap-y-0
            lg:px-1.5 lg:pb-0 lg:text-center lg:[align-content:safe_center]"
          >
            {workProjects.map((project) => (
              <div key={project.title} className="lg:grid lg:row-span-4 lg:grid-rows-subgrid">
                <h1 className="mb-8 lg:mb-6">{project.title}</h1>
                <a
                  href={project.href}
                  target={project.href.startsWith('/') ? undefined : '_blank'}
                  rel="noreferrer"
                  className="block group"
                >
                  <Image
                    src={project.src}
                    alt={project.alt}
                    className="w-full lg:aspect-[3/2] object-cover rounded-lg transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </a>
                <p className="text-zinc-400 mt-8 lg:mt-6 lg:text-balance">{project.description}</p>
                <a
                  href={project.href}
                  target={project.href.startsWith('/') ? undefined : '_blank'}
                  rel="noreferrer"
                  className="mt-3 inline-block justify-self-center underline underline-offset-4"
                >
                  {project.linkText} →
                </a>
              </div>
            ))}
            {/* image stack example */}
            {/* <div className="text-center max-w-md mt-16">
            <h1 className="mb-8">CohenChessClub</h1>
            <ImgStack
              images={mosaicImages}
              size={{ type: 'aspect-ratio', width: 400, ratio: 'wide' }}
            />
            <p className="text-zinc-400 mt-8">
              A Scala Play Framework web application for managing chess tournaments and player
              rankings.
            </p>
          </div> */}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="home h-screen w-full bg-[#1f1f1f] text-white overflow-hidden flex flex-col p-8">
      <NavBar />

      <div className="home-hero flex-1 relative overflow-hidden rounded-xl">
        <picture>
          <source
            type="image/avif"
            media="(max-width: 767px) and (max-aspect-ratio: 3/4)"
            srcSet="/img/header-portrait.avif"
          />
          <source
            type="image/webp"
            media="(max-width: 767px) and (max-aspect-ratio: 3/4)"
            srcSet="/img/header-portrait.webp"
          />
          <source
            type="image/avif"
            srcSet="/img/header-960.avif 960w, /img/header-1600.avif 1600w, /img/header-2400.avif 2400w"
            sizes="100vw"
          />
          <img
            ref={heroImage}
            alt=""
            src="/img/header-1600.webp"
            srcSet="/img/header-960.webp 960w, /img/header-1600.webp 1600w, /img/header-2400.webp 2400w"
            sizes="100vw"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
        <div className="home-shade absolute inset-0" />
        <SkyFlock image={heroImage} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center [text-shadow:0_1px_5px_rgb(0_0_0/55%)]">
            <h1 className="mb-2 text-white drop-shadow-lg text-lg">Miles, programmer</h1>
            <p className="text-zinc-200 drop-shadow-lg">Web & software development.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ShieldProps {
  size?: number;
  className?: string;
}

const SH = {
  o: "M606 86 Q627 74 648 86 C760 142 880 196 1000 244 Q1078 280 1078 372 L1078 570 C1078 820 900 1010 648 1156 Q627 1170 606 1156 C354 1010 176 820 176 570 L176 372 Q176 280 254 244 C374 196 494 142 606 86 Z",
  m: "M612 224 Q627 215 642 224 C730 268 840 315 928 348 Q959 360 959 394 L959 560 C959 750 840 880 646 1003 Q627 1016 608 1003 C414 880 295 750 295 560 L295 394 Q295 360 326 348 C414 315 524 268 612 224 Z",
  i: "M612 307 Q627 298 642 307 C710 340 800 378 868 401 Q891 410 891 436 L891 570 C891 718 800 830 644 928 Q627 940 610 928 C454 830 363 718 363 570 L363 436 Q363 410 386 401 C454 378 544 340 612 307 Z",
};

export default function Shield({ size = 44, className = '' }: ShieldProps) {
  const width = Math.round(size * 906 / 1096);
  return (
    <svg width={width} height={size} viewBox="174 74 906 1096" aria-hidden="true" className={className}>
      <path d={SH.o} fill="#08765D" />
      <path d={SH.m} fill="#B9F0D8" />
      <path d={SH.i} fill="#FBFBFB" />
      <path d="M496 451H771M496 540H771" stroke="#08765D" strokeWidth="52" strokeLinecap="round" fill="none" />
      <path d="M596 451C662 451 696 492 696 540C696 598 648 628 580 628H497" stroke="#08765D" strokeWidth="50" strokeLinecap="round" fill="none" />
      <path fill="#08765D" d="M474 618C480 606 490 603 504 603H530L732 808C746 822 736 838 718 838H684Q672 838 664 830L478 645Q466 632 474 618Z" />
    </svg>
  );
}

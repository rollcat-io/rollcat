export const CARD = 'rounded-[14px] border bg-[#0a0716]/72';
export const CELL = 'border-b border-white/3.5 px-3 py-2';
export const HEAD_CELL =
	'border-b border-white/5 px-3 py-2.25 text-left text-[7px] font-medium tracking-[0.16em] text-muted';
export const MONO = 'font-mono text-[8.5px]';
export const GHOST =
	'cursor-pointer rounded-[7px] border border-white/10 bg-transparent px-2.5 py-1.75 text-[8px] tracking-[0.16em] text-muted-strong no-underline hover:border-ice/35 hover:text-white';
export const PRIMARY =
	'inline-block cursor-pointer rounded-[9px] border border-neon/45 bg-neon/10 px-4.5 py-2.75 text-[9px] font-bold tracking-[0.16em] text-neon no-underline';
export const GHOST_PRIMARY =
	'inline-block cursor-pointer rounded-[9px] border border-white/14 bg-transparent px-4.5 py-2.75 text-[9px] font-bold tracking-[0.16em] text-muted-strong no-underline';
export const TABLE = 'w-full border-collapse whitespace-nowrap text-[9px]';
export const GATE =
	'mx-auto mt-[12vh] w-[min(560px,100%)] rounded-[18px] border border-violet/22 bg-[#090614]/85 p-8 text-center shadow-[0_30px_90px_rgba(0,0,0,0.6),0_0_60px_rgba(164,92,255,0.07)] max-sm:mt-[8vh] max-sm:p-5.5';
export const GATE_TITLE =
	'mt-0 mb-2.5 font-display text-[clamp(20px,4vw,30px)] font-extrabold tracking-[0.08em] text-[#f2f4ff]';
export const GATE_COPY = 'mt-0 mb-5 text-[11px] leading-[1.6] text-muted-strong';

export function netClass(value: number): string {
	return value > 0 ? 'text-neon' : value < 0 ? 'text-hot' : 'text-[#dfe4ff]';
}

export function statusClass(status: string): string {
	if (status === 'won') return 'text-neon';
	if (status === 'lost') return 'text-hot';
	if (status === 'void') return 'text-muted';
	return 'text-warn';
}

export function withdrawalStatusClass(status: string): string {
	if (status === 'confirmed') return 'text-neon';
	if (status === 'failed') return 'text-hot';
	return 'text-warn';
}

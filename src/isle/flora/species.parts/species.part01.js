// The tree2 plant library (src/forest/trees.ts + src/forest/plants.ts), ported verbatim: every generator keeps
// its shapes, proportions, colours, random draws and level-of-detail switches exactly as authored. Only the
// imports changed (the engine's three-compatible math instead of three.js).
//
//   trees      broadleaf (4 palettes), palm, tree fern, tropical banana, mangrove, bald cypress, dead snag
//   plants     shrub (leafy / flowering / elephant ear), sedge, reed stand, lily pads, calamites,
//              cypress knees, fallen log, mossy rock, wildflowers
import { GB, V, C, mixc } from './builder.js';

/** Atlas cells as [u0, v0, u1, v1] (three.js convention: v = 0 at the bottom of the painted canvas). */
export const CELLS = {
	leaf: [ 0, 0.5, 0.5, 1 ],
	frond: [ 0.5, 0.5, 1, 1 ],
	moss: [ 0, 0, 0.5, 0.5 ],
	spray: [ 0.5, 0, 1, 0.5 ],
};

// ---- rng helpers (tree2 src/forest/rng.ts)
export function mulberry32( seed ) {

	let a = seed >>> 0;
	return () => {

		a = ( a + 0x6d2b79f5 ) >>> 0;
		let t = a;
		t = Math.imul( t ^ ( t >>> 15 ), t | 1 );
		t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 );
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;

	};

}
export const rr = ( r, a, b ) => a + ( b - a ) * r();
export const lerp = ( a, b, t ) => a + ( b - a ) * t;

const TAU = Math.PI * 2;
const UP = V( 0, 1, 0 );
const cl = ( x ) => Math.max( 0, Math.min( 1, x ) );
const polar = ( a, el ) => V( Math.cos( a ) * Math.cos( el ), Math.sin( el ), Math.sin( a ) * Math.cos( el ) );
const sideOf = ( a ) => V( - Math.sin( a ), 0, Math.cos( a ) );

/** straight run with quadratic lift (+) or droop (-) */
export function path( start, dir, len, n, lift ) {

	const pts = [];
	for ( let k = 0; k <= n; k ++ ) {

		const u = k / n;
		pts.push( V( start.x + dir.x * len * u, start.y + dir.y * len * u + lift * len * u * u, start.z + dir.z * len * u ) );

	}
	return pts;

}

// =====================================================================================================
// TREES
// =====================================================================================================

const BROADLEAF_PAL = [
	[ '#2a8424', '#86cf38' ],
	[ '#3b962a', '#b2da40' ],
	[ '#17753a', '#58bb4c' ],
	[ '#c8482a', '#ffae3e' ],
];

/** BROADLEAF — the fluffy canopy tree (tree1's look rebuilt procedurally). */
export function broadleaf( r, lod, pal = 0 ) {

	const g = new GB();
	const H = rr( r, 13, 19 );
	const R0 = H * 0.036;
	g.swayFn = ( y ) => 0.55 * cl( y / H ) ** 2;
	const bark = C( '#5a3d2b' );
	const barkD = C( '#2e2018' );
	const moss = C( '#4f7028' );
	const ph = r() * TAU;
	const top = H * 0.5;
	const lx = rr( r, - 1, 1 ) * H * 0.05;
	const lz = rr( r, - 1, 1 ) * H * 0.05;
	const trunk = [];
	for ( let k = 0; k <= 5; k ++ ) {

		const t = k / 5;
		trunk.push( V( lx * t * t + Math.sin( t * 3 + ph ) * 0.3 * t, - 0.5 + t * ( top + 0.5 ), lz * t * t + Math.cos( t * 2.6 + ph ) * 0.3 * t ) );

	}
	g.tube(
		trunk,
		( t, a ) => R0 * ( 1 - 0.45 * t ) * ( 1 + ( 1 - t ) ** 7 * ( 1.1 + 0.7 * Math.sin( a * 5 + ph ) ) ),
		lod ? 5 : 10,
		( t, a ) => mixc( mixc( barkD, bark, t * 3 + 0.3 ), moss, cl( 0.7 - t * 2.5 ) * cl( Math.sin( a + ph ) + 0.3 ) ),
		{ ao: ( t ) => 0.5 + 0.5 * cl( t * 2.5 ) },
	);
	const nb = lod ? 4 : 5 + ( ( r() * 2 ) | 0 );
	const blobs = [];
	for ( let b = 0; b < nb; b ++ ) {

		const dir = polar( ( b / nb ) * TAU + rr( r, - 0.4, 0.4 ), rr( r, 0.35, 0.95 ) );
		const pts = path( trunk[ 3 + ( b % 3 ) ], dir, H * rr( r, 0.24, 0.36 ), 3, 0.18 );
		g.tube( pts, ( t ) => R0 * 0.5 * ( 1 - 0.8 * t ) + 0.03, lod ? 4 : 6, () => bark, { ao: () => 0.7 } );
		blobs.push( { c: pts[ 3 ], rad: H * rr( r, 0.15, 0.2 ) } );
		if ( ! lod ) blobs.push( { c: pts[ 2 ].clone().add( V( rr( r, - 1, 1 ), rr( r, 0.5, 1.5 ), rr( r, - 1, 1 ) ) ), rad: H * rr( r, 0.1, 0.14 ) } );

	}
	blobs.push( { c: V( trunk[ 5 ].x, top + H * 0.3, trunk[ 5 ].z ), rad: H * rr( r, 0.17, 0.22 ) } );
	const cc = V();
	blobs.forEach( ( b ) => cc.add( b.c ) );
	cc.multiplyScalar( 1 / blobs.length );
	cc.y -= H * 0.06;
	const cD = C( BROADLEAF_PAL[ pal ][ 0 ] );
	const cL = C( BROADLEAF_PAL[ pal ][ 1 ] );
	for ( const b of blobs )
		g.canopy(
			b.c,
			V( b.rad * 1.15, b.rad * 0.85, b.rad * 1.15 ),
			lod ? 7 : 20,
			b.rad * ( lod ? 0.95 : 0.62 ),
			CELLS.leaf,
			r,
			( up, rg ) => mixc( cD, cL, 0.45 + up * 0.45 + ( rg() - 0.5 ) * 0.35 ),
			cc,
			0.06,
		);
	return g;

}

/** PALM — curved ringed trunk, arching pinnate fronds, coconuts. */
export function palm( r, lod ) {

	const g = new GB();
	const H = rr( r, 8.5, 14 );
	const lean = rr( r, 0.08, 0.3 ) * H;
	const la = r() * TAU;
	g.swayFn = ( y ) => 0.9 * cl( y / H ) ** 2;
	const N = lod ? 5 : 9;
	const tr = [];
	for ( let k = 0; k <= N; k ++ ) {

		const t = k / N;
		const o = lean * Math.pow( t, 1.7 );
		tr.push( V( Math.cos( la ) * o, - 0.4 + t * ( H + 0.4 ), Math.sin( la ) * o ) );

	}
	const bA = C( '#a08a64' );
	const bB = C( '#6b583f' );
	g.tube(
		tr,
		( t ) => 0.2 * ( 1 - 0.3 * t ) * ( 1 + ( 1 - t ) ** 8 * 0.9 ) * ( 1 + ( lod ? 0 : 0.09 * Math.sin( t * H * 7 ) ) ),
		lod ? 5 : 7,
		( t ) => mixc( bA, bB, 0.5 + 0.5 * Math.sin( t * H * 7 ) ),
		{ ao: ( t ) => 0.7 + 0.3 * t },
	);
	const top = tr[ N ];
	const nf = lod ? 7 : 13;
	const fD = C( '#2b7d2a' );
	const fL = C( '#a4d142' );
	const fOld = C( '#b39a44' );
	for ( let i = 0; i < nf; i ++ ) {

		const a = ( i / nf ) * TAU + rr( r, - 0.25, 0.25 );
		const tier = ( i * 0.618 ) % 1;
		const L = rr( r, 3.4, 4.6 );
		const pts = path( top, polar( a, lerp( - 0.2, 1.15, tier ) ), L, lod ? 3 : 5, - 0.6 + 0.2 * tier );
		const old = tier < 0.14;
		g.strip( pts, () => L * 0.2, V( - Math.sin( a ), 0, Math.cos( a ) ), {
			cell: CELLS.frond,
			fold: - 0.4,
			color: ( t ) => ( old ? fOld : mixc( fD, fL, t * 0.8 + 0.1 ) ),
			flut: ( t ) => 0.1 * t,
			sway: ( t ) => 0.25 * t,
			ao: ( t ) => 0.72 + 0.28 * t,
		} );

	}
	if ( ! lod ) {

		const nut = C( '#5d4a2a' );
		for ( let i = 0; i < 4; i ++ ) {

			const a = r() * TAU;
			g.blob( V( top.x + Math.cos( a ) * 0.26, top.y - 0.32, top.z + Math.sin( a ) * 0.26 ), V( 0.16, 0.19, 0.16 ), 3, 5, () => nut );

		}

	}
	g.lean = la; // (the direction the crown leans: the scatter turns beach palms to lean over the sand toward the sea)
	return g;

}

/** TREE FERN — fibrous trunk and a parasol of drooping fronds. */
export function treeFern( r, lod ) {

	const g = new GB();
	const H = rr( r, 2.6, 5 );
	g.swayFn = ( y ) => 0.35 * cl( y / H ) ** 2;
	const bx = rr( r, - 0.4, 0.4 );
	const bz = rr( r, - 0.4, 0.4 );
	const tr = [ V( 0, - 0.3, 0 ), V( bx * 0.4, H * 0.5, bz * 0.4 ), V( bx, H, bz ) ];
	const tA = C( '#3a2a1e' );
	const tB = C( '#5e4a34' );
	g.tube( tr, ( t, a ) => 0.19 * ( 1 - 0.25 * t ) * ( 1 + 0.12 * Math.sin( a * 4 + t * 20 ) ), lod ? 5 : 7, ( t, a ) => mixc( tA, tB, 0.5 + 0.5 * Math.sin( a * 3 + t * 30 ) ), {
		ao: ( t ) => 0.65 + 0.35 * t,
	} );
	const top = tr[ 2 ];
	const nf = lod ? 7 : 14;
	const fD = C( '#2f8f2c' );
	const fL = C( '#a3d848' );
	for ( let i = 0; i < nf; i ++ ) {

		const a = ( i / nf ) * TAU + rr( r, - 0.2, 0.2 );
		const L = rr( r, 2.3, 3.3 );
		const pts = path( top, polar( a, rr( r, 0.2, 0.95 ) ), L, lod ? 3 : 5, - 0.62 );
		g.strip( pts, () => L * 0.21, V( - Math.sin( a ), 0, Math.cos( a ) ), {
			cell: CELLS.frond,
			fold: - 0.25,
			color: ( t ) => mixc( fD, fL, t * 0.7 + 0.15 ),
			flut: ( t ) => 0.08 * t,
			sway: ( t ) => 0.15 * t,
			ao: ( t ) => 0.7 + 0.3 * t,
		} );

	}
	if ( ! lod ) {

		const dead = C( '#7a5a30' );
		for ( let i = 0; i < 4; i ++ ) {

			const a = r() * TAU;
			g.strip( path( top, polar( a, - 1.1 ), 1.7, 3, - 0.1 ), () => 0.32, V( - Math.sin( a ), 0, Math.cos( a ) ), {
				cell: CELLS.frond,
				color: () => dead,
				flut: ( t ) => 0.05 * t,
				ao: () => 0.7,
			} );

		}

	}
	return g;

}

/** TROPICAL BANANA — fleshy pseudostem with huge paddle leaves and a fruit bunch. */
export function banana( r, lod ) {

	const g = new GB();
	const H = rr( r, 2.2, 3.4 );
	g.swayFn = ( y ) => 0.3 * cl( y / H ) ** 2;
	const sA = C( '#7d8436' );
	const sB = C( '#b0c450' );
	const sBr = C( '#6b5a2c' );
	g.tube( [ V( 0, - 0.3, 0 ), V( 0.05, H * 0.5, 0.03 ), V( 0, H, 0 ) ], ( t ) => 0.21 * ( 1 - 0.45 * t ), lod ? 5 : 7, ( t, a ) => mixc( mixc( sA, sB, t ), sBr, cl( Math.sin( a * 3 + t * 5 ) * 0.6 - 0.2 ) ), {
		ao: ( t ) => 0.7 + 0.3 * t,
	} );
	const nl = lod ? 5 : 8 + ( ( r() * 3 ) | 0 );
	const lD = C( '#22872c' );
	const lL = C( '#7cc644' );
	const rib = C( '#cfe072' );
	for ( let i = 0; i < nl; i ++ ) {

		const a = i * 2.4 + rr( r, - 0.3, 0.3 );
		const el = rr( r, 0.3, 1.25 );
		const L = rr( r, 2.0, 3.0 );
		const W = L * rr( r, 0.15, 0.19 );
		const pts = path( V( 0, H * 0.94, 0 ), polar( a, el ), L, lod ? 3 : 6, - 0.6 * ( 1.35 - el ) );
		g.strip( pts, ( t ) => ( t < 0.12 ? 0.03 + t * 0.25 : W * Math.pow( Math.sin( Math.PI * cl( ( ( t - 0.1 ) / 0.9 ) * 0.93 + 0.04 ) ), 0.5 ) ), V( - Math.sin( a ), 0, Math.cos( a ) ), {
			fold: 0.22,
			color: ( t, e ) => mixc( rib, mixc( lD, lL, t * 0.8 + rr( r, 0, 0.2 ) ), e ),
			flut: ( t ) => 0.07 * t,
			sway: ( t ) => 0.15 * t,
			ao: ( t ) => 0.7 + 0.3 * t,
		} );

	}
	if ( ! lod ) {

		const fruit = C( '#d2c63a' );
		const bud = C( '#6d2a4a' );
		g.blob( V( 0.36, H * 0.72, 0.1 ), V( 0.17, 0.3, 0.17 ), 3, 6, () => fruit, r, 0.3 );
		g.blob( V( 0.4, H * 0.72 - 0.44, 0.1 ), V( 0.09, 0.16, 0.09 ), 3, 5, () => bud );

	}
	return g;

}

/** MANGROVE — stilt roots arching into the water under a broad, glossy crown. */
export function mangrove( r, lod ) {

	const g = new GB();
	const H = rr( r, 6, 9 );
	const hr = rr( r, 1.5, 2.4 );
	g.swayFn = ( y ) => 0.3 * cl( ( y - hr ) / H ) ** 2;
	const bark = C( '#6f5c48' );
	const barkD = C( '#342b22' );
	const nr = lod ? 6 : 11;
	for ( let i = 0; i < nr; i ++ ) {

		const a = ( i / nr ) * TAU + rr( r, - 0.25, 0.25 );
		const R = rr( r, 1.4, 2.9 );
		const y0 = hr * rr( r, 0.55, 1.05 );
		const pts = [];
		for ( let k = 0; k <= 4; k ++ ) {

			const u = k / 4;
			const rad = R * Math.pow( u, 0.8 );
			pts.push( V( Math.cos( a ) * rad, y0 + ( - 1.1 - y0 ) * u * u + 0.4 * Math.sin( u * Math.PI ), Math.sin( a ) * rad ) );

		}
		g.tube( pts, ( t ) => 0.09 * ( 1 - 0.4 * t ), lod ? 3 : 5, ( t ) => mixc( bark, barkD, t ), { ao: ( t ) => 1 - 0.45 * t } );

	}
	const tt = V( rr( r, - 0.5, 0.5 ), H * 0.45, rr( r, - 0.5, 0.5 ) );
	g.tube( [ V( 0, hr * 0.5, 0 ), V( tt.x * 0.4, ( hr + tt.y ) * 0.5, tt.z * 0.4 ), tt ], ( t ) => 0.22 * ( 1 - 0.35 * t ), lod ? 5 : 7, () => bark, { ao: () => 0.8 } );
	const nb = lod ? 3 : 4;
	const blobs = [];
	for ( let b = 0; b < nb; b ++ ) {

		const pts = path( tt, polar( ( b / nb ) * TAU + rr( r, - 0.4, 0.4 ), rr( r, 0.2, 0.6 ) ), H * rr( r, 0.3, 0.44 ), 3, 0.12 );
		g.tube( pts, ( t ) => 0.11 * ( 1 - 0.75 * t ) + 0.025, lod ? 3 : 5, () => bark, { ao: () => 0.7 } );
		blobs.push( { c: pts[ 3 ], rad: H * rr( r, 0.2, 0.26 ) } );
		if ( ! lod && r() < 0.75 ) {

			const p = pts[ 2 ];
			g.tube( [ p.clone(), V( p.x + rr( r, - 0.2, 0.2 ), p.y - rr( r, 1.4, 2.8 ), p.z + rr( r, - 0.2, 0.2 ) ) ], () => 0.022, 3, () => barkD, { ao: () => 0.8 } );

		}

	}
	blobs.push( { c: V( tt.x, tt.y + H * 0.22, tt.z ), rad: H * 0.24 } );
	const cc = V( tt.x, tt.y + H * 0.05, tt.z );
	const cD = C( '#1b6a32' );
	const cL = C( '#62b03c' );
	for ( const b of blobs ) g.canopy( b.c, V( b.rad * 1.3, b.rad * 0.6, b.rad * 1.3 ), lod ? 7 : 18, b.rad * ( lod ? 0.9 : 0.6 ), CELLS.leaf, r, ( up, rg ) => mixc( cD, cL, 0.4 + up * 0.5 + ( rg() - 0.5 ) * 0.3 ), cc, 0.05 );
	return g;

}

/** BALD CYPRESS — fluted buttress, feathery tiers, curtains of Spanish moss. */
export function cypress( r, lod ) {

	const g = new GB();
	const H = rr( r, 20, 29 );
	const R0 = H * 0.021;
	g.swayFn = ( y ) => 0.5 * cl( y / H ) ** 2;
	const bark = C( '#735747' );
	const barkL = C( '#96806f' );
	const barkD = C( '#30241d' );
	const nfl = 5 + ( ( r() * 3 ) | 0 );
	const ph = r() * TAU;
	const tr = [];
	for ( let k = 0; k <= 7; k ++ ) {

		const t = Math.pow( k / 7, 1.6 );
		tr.push( V( Math.sin( t * 4 + ph ) * 0.2 * t, - 0.9 + t * ( H + 0.9 ), Math.cos( t * 3 + ph ) * 0.2 * t ) );

	}
	g.tube(
		tr,
		( t, a ) => R0 * ( 1 - 0.72 * t ) * ( 1 + ( 1 - t ) ** 10 * ( 1.9 + 1.1 * Math.sin( a * nfl + ph ) ) ),
		lod ? 6 : 14,
		( t, a ) => mixc( mixc( barkD, bark, t * 5 + 0.25 ), barkL, cl( 0.5 + 0.5 * Math.sin( a * nfl + ph ) ) * 0.6 ),
		{ ao: ( t ) => 0.5 + 0.5 * cl( t * 4 ) },
	);
	const nb = lod ? 6 : 11;
	const fD = C( '#55852f' );
	const fL = C( '#b1cb5c' );
	const mossA = C( '#7f8f74' );
	const mossB = C( '#b3bfa2' );
	const nUp = V();
	for ( let i = 0; i < nb; i ++ ) {

		const f = i / ( nb - 1 );
		const y = H * ( 0.42 + 0.53 * f );
		const a = i * 2.4 + rr( r, - 0.4, 0.4 );
		const len = H * ( 0.3 - 0.19 * f ) * rr( r, 0.8, 1.15 );
		const dir = polar( a, rr( r, 0.0, 0.3 ) );
		const side = V( - Math.sin( a ), 0, Math.cos( a ) );
		const pts = path( V( 0, y, 0 ), dir, len, 3, 0.1 );
		g.tube( pts, ( t ) => R0 * 0.3 * ( 1 - 0.8 * t ) + 0.03, lod ? 3 : 4, () => bark, { ao: () => 0.75 } );
		nUp.copy( UP ).multiplyScalar( 0.8 ).addScaledVector( dir, 0.5 ).normalize();
		const nc = lod ? 1 : 2;
		for ( let j = 0; j < nc; j ++ ) {

			const p = pts[ 1 + j ].clone();
			const s = len * rr( r, 0.34, 0.46 );
			const tilt = rr( r, - 0.5, 0.5 );
			const right = side.clone().multiplyScalar( Math.cos( tilt ) * s ).addScaledVector( UP, Math.sin( tilt ) * s );
			g.card( p.addScaledVector( dir, s * 0.5 ), right, dir.clone().multiplyScalar( s ), nUp, CELLS.spray, mixc( fD, fL, r() ), { flut: 0.05, ao: 0.9 } );

		}
		const br = len * 0.3;
		g.canopy( pts[ 3 ], V( br * 1.2, br * 0.6, br * 1.2 ), lod ? 3 : 6, br * 0.95, CELLS.spray, r, ( up, rg ) => mixc( fD, fL, 0.5 + up * 0.4 + ( rg() - 0.5 ) * 0.3 ), V( 0, y, 0 ), 0.05 );
		const nm = lod ? 1 : 3;
		for ( let j = 0; j < nm; j ++ ) {

			const p = pts[ 1 + ( ( r() * 3 ) | 0 ) ];
			const hm = rr( r, 2.2, 4.6 ) * 0.5;
			const ya = r() * TAU;
			g.card( V( p.x, p.y - hm, p.z ), V( Math.cos( ya ), 0, Math.sin( ya ) ).multiplyScalar( rr( r, 0.5, 0.95 ) ), V( 0, hm, 0 ), nUp, CELLS.moss, mixc( mossA, mossB, r() ), {
				flut: 0.03,
				ao: 0.95,
				swayBottom: 0.9,
				round: 0.15,
			} );

		}

	}
	g.canopy( V( 0, H * 0.97, 0 ), V( H * 0.1, H * 0.07, H * 0.1 ), lod ? 4 : 9, H * 0.075, CELLS.spray, r, ( up, rg ) => mixc( fD, fL, 0.55 + up * 0.4 + ( rg() - 0.5 ) * 0.3 ), V( 0, H * 0.9, 0 ), 0.05 );
	return g;

}

/** DEAD SNAG — bleached, broken trunk with bare limbs and bracket fungi. */
export function snag( r, lod ) {

	const g = new GB();
	const H = rr( r, 7, 13 );
	const R0 = H * 0.03 + 0.1;
	const cA = C( '#aaa193' );
	const cB = C( '#6d6257' );
	const cD = C( '#352e28' );
	const ph = r() * TAU;
	const lx = rr( r, - 0.8, 0.8 );
	const lz = rr( r, - 0.8, 0.8 );
	const tr = [];
	for ( let k = 0; k <= 5; k ++ ) {

		const t = k / 5;
		tr.push( V( lx * t * t + Math.sin( t * 5 + ph ) * 0.12, - 0.5 + t * ( H + 0.5 ), lz * t * t + Math.cos( t * 4 + ph ) * 0.12 ) );

	}
	const rad = ( t, a ) => R0 * ( 1 - 0.5 * t ) * ( 1 + 0.13 * Math.sin( a * 3 + ph + t * 4 ) ) * ( 1 + ( 1 - t ) ** 8 * 0.8 );
	g.tube( tr, rad, lod ? 5 : 8, ( t, a ) => mixc( mixc( cD, cA, t * 4 ), cB, 0.5 + 0.5 * Math.sin( a * 2 + t * 9 + ph ) ), { cap: true, capColor: cD, ao: ( t ) => 0.6 + 0.4 * cl( t * 3 ) } );
	const top = tr[ 5 ];
	for ( let i = 0; i < 3; i ++ ) {

		const a = r() * TAU;
		const b = V( top.x + Math.cos( a ) * R0 * 0.3, top.y - 0.2, top.z + Math.sin( a ) * R0 * 0.3 );
		g.tube( [ b, V( b.x + Math.cos( a ) * 0.1, b.y + rr( r, 0.6, 1.5 ), b.z + Math.sin( a ) * 0.1 ) ], ( t ) => R0 * 0.2 * ( 1 - t ) + 0.005, 3, () => cA );

	}
	const nb = lod ? 2 : 4;
	for ( let i = 0; i < nb; i ++ ) {

		const k = 2 + ( ( r() * 3 ) | 0 );
		const dir = polar( r() * TAU, rr( r, 0.1, 0.7 ) );
		const len = rr( r, 1.3, 3.3 );
		const mid = tr[ k ].clone().addScaledVector( dir, len * 0.5 );
		const end = mid.clone().add( V( dir.x + rr( r, - 0.5, 0.5 ), rr( r, 0.2, 1.0 ), dir.z + rr( r, - 0.5, 0.5 ) ).multiplyScalar( len * 0.5 ) );
		g.tube( [ tr[ k ], mid, end ], ( t ) => R0 * 0.34 * ( 1 - t ) + 0.015, lod ? 3 : 5, ( t ) => mixc( cB, cA, t ) );
		if ( ! lod && r() < 0.6 ) g.tube( [ mid, mid.clone().add( V( rr( r, - 1, 1 ), rr( r, 0.3, 1.2 ), rr( r, - 1, 1 ) ) ) ], ( t ) => 0.06 * ( 1 - t ) + 0.01, 3, () => cA );

	}
	if ( ! lod ) {

		const fi = C( '#f0d596' );
		const fo = C( '#c6712a' );
		for ( let i = 0; i < 4; i ++ ) {

			const a = ph + i * 0.5;
			const y = 0.8 + i * 0.45;
			const rr0 = rad( y / H, 0 ) * 0.9;
			const out = V( Math.cos( a ), 0, Math.sin( a ) );
			g.fan( V( out.x * rr0, y, out.z * rr0 ), out.clone().multiplyScalar( 0.3 ), V( - out.z, 0, out.x ).multiplyScalar( 0.3 ), 5, Math.PI, - Math.PI / 2, fi, fo, 0 );

		}

	}
	return g;

}

// =====================================================================================================
// PLANTS
// =====================================================================================================

/** SHRUB — kind 0 leafy, 1 flowering, 2 giant "elephant ear" leaves. */
export function shrub( r, lod, kind = 0 ) {

	const g = new GB();
	g.swayFn = ( y ) => 0.06 * Math.max( 0, y );
	if ( kind === 2 ) {

		const nl = lod ? 5 : 9;
		const lD = C( '#1f7d2e' );
		const lL = C( '#6fc446' );
		const rib = C( '#c9e27a' );
		const stem = C( '#5a8a3a' );
		for ( let i = 0; i < nl; i ++ ) {

			const a = i * 2.4 + rr( r, - 0.3, 0.3 );
			const el = rr( r, 0.55, 1.25 );
			const p1 = polar( a, el ).multiplyScalar( rr( r, 0.6, 1.25 ) );
			if ( ! lod ) g.tube( [ V( 0, - 0.1, 0 ), p1.clone().multiplyScalar( 0.5 ).add( V( 0, 0.12, 0 ) ), p1 ], () => 0.022, 3, () => stem );
			const L = rr( r, 0.75, 1.2 );
			const W = L * 0.44;
			g.strip( path( p1, polar( a, el - 1.0 ), L, lod ? 2 : 4, - 0.25 ), ( t ) => W * Math.pow( Math.sin( Math.PI * cl( t * 0.92 + 0.06 ) ), 0.45 ) * ( 1.15 - 0.5 * t ), sideOf( a ), {
				fold: 0.14,
				color: ( t, e ) => mixc( rib, mixc( lD, lL, t * 0.6 + rr( r, 0, 0.3 ) ), e ),
				flut: ( t ) => 0.04 * t,
				ao: ( t ) => 0.75 + 0.25 * t,
			} );

		}
		return g;

	}
	const nb = lod ? 3 : 5;
	const cD = C( kind ? '#2b7a34' : '#226e27' );
	const cL = C( kind ? '#8fca48' : '#7dc43c' );
	const wood = C( '#4a3626' );
	const cc = V( 0, 0.45, 0 );
	const petal = C( [ '#ff6fae', '#ffa52e', '#fff3e0', '#b47cff' ][ ( r() * 4 ) | 0 ] );
	for ( let i = 0; i < nb; i ++ ) {

		const a = ( i / nb ) * TAU + rr( r, - 0.4, 0.4 );
		const d = rr( r, 0.15, 0.7 );
		const c = V( Math.cos( a ) * d, rr( r, 0.5, 1.15 ), Math.sin( a ) * d );
		const rad = rr( r, 0.45, 0.78 );
		if ( ! lod ) g.tube( [ V( 0, - 0.1, 0 ), c ], ( t ) => 0.035 * ( 1 - 0.6 * t ), 3, () => wood, { ao: () => 0.6 } );
		g.canopy( c, V( rad, rad * 0.8, rad ), lod ? 4 : 9, rad * 0.78, CELLS.leaf, r, ( up, rg ) => mixc( cD, cL, 0.45 + up * 0.45 + ( rg() - 0.5 ) * 0.3 ), cc, 0.04 );
		if ( kind === 1 && ! lod )
			for ( let k = 0; k < 4; k ++ ) {

				const dir = polar( r() * TAU, rr( r, 0.1, 1.3 ) );
				g.blob( V( c.x + dir.x * rad, c.y + dir.y * rad * 0.8, c.z + dir.z * rad ), V( 0.085, 0.085, 0.085 ), 2, 4, () => petal, undefined, 0, 1 );

			}

	}
	return g;

}

/** SEDGE — dense arching tussock with seed stalks. */
export function sedge( r, lod ) {

	const g = new GB();
	g.swayFn = ( y ) => 0.14 * Math.max( 0, y );
	const cA = C( '#3a7c28' );
	const cB = C( '#c2cf52' );
	const seed = C( '#7a5527' );
	const n = lod ? 14 : 30;
	for ( let i = 0; i < n; i ++ ) {

		const a = r() * TAU;
		const stalk = i % 6 === 0;
		const L = stalk ? rr( r, 0.9, 1.3 ) : rr( r, 0.5, 1.0 );
		const b = V( Math.cos( a ) * rr( r, 0, 0.14 ), - 0.05, Math.sin( a ) * rr( r, 0, 0.14 ) );
		g.strip( path( b, polar( a, stalk ? rr( r, 1.2, 1.5 ) : rr( r, 0.65, 1.4 ) ), L, 2, stalk ? - 0.08 : - 0.4 ), ( t ) => 0.045 * ( 1 - 0.85 * t ) + 0.004, sideOf( a + rr( r, - 0.6, 0.6 ) ), {
			color: ( t ) => ( stalk && t > 0.7 ? seed : mixc( cA, cB, t ) ),
			flut: ( t ) => 0.04 * t,
			ao: ( t ) => 0.55 + 0.45 * t,
		} );

	}
	return g;

}

/** REED STAND — tall stalks with cattail heads and feathery plumes. */
export function reeds( r, lod ) {

	const g = new GB();
	g.swayFn = ( y ) => 0.1 * Math.max( 0, y );
	const cA = C( '#4a8a2c' );
	const cB = C( '#c6c862' );
	const head = C( '#5c3418' );
	const plume = C( '#e0d09c' );
	const n = lod ? 9 : 18;
	for ( let i = 0; i < n; i ++ ) {

		const a = r() * TAU;
		const d = Math.sqrt( r() ) * 0.95;
		const h = rr( r, 2.0, 3.2 );
		const la = r() * TAU;
		const pts = path( V( Math.cos( a ) * d, - 0.9, Math.sin( a ) * d ), polar( la, rr( r, 1.36, 1.54 ) ), h + 0.9, 3, - 0.03 );
		const sd = sideOf( r() * TAU );
		g.strip( pts, ( t ) => 0.04 * ( 1 - 0.5 * t ) + 0.008, sd, { color: ( t ) => mixc( cA, cB, t ), flut: ( t ) => 0.03 * t, ao: ( t ) => 0.6 + 0.4 * t } );
		const nl = lod ? 1 : 2;
		for ( let k = 0; k < nl; k ++ ) {

			const a2 = r() * TAU;
			g.strip( path( pts[ 1 + k ], polar( a2, rr( r, 0.85, 1.3 ) ), rr( r, 0.9, 1.5 ), 2, - 0.5 ), ( t ) => 0.055 * ( 1 - t ) + 0.006, sideOf( a2 ), {
				color: ( t ) => mixc( cA, cB, t * 0.8 ),
				flut: ( t ) => 0.05 * t,
				ao: ( t ) => 0.7 + 0.3 * t,
			} );

		}
		const top = pts[ 3 ];
		if ( r() < 0.55 ) g.tube( [ V( top.x, top.y - 0.34, top.z ), top.clone() ], () => 0.05, lod ? 4 : 5, () => head, { cap: true } );
		else g.card( V( top.x, top.y + 0.2, top.z ), sd.clone().multiplyScalar( 0.15 ), V( 0, 0.32, 0 ), UP, CELLS.frond, plume, { flut: 0.04, ao: 1 } );

	}
	return g;

}

/** LILY PAD CLUSTER — notched floating pads with lotus blooms. */
export function lily( r, lod ) {

	const g = new GB();
	const cIn = C( '#86d259' );
	const cOut = C( '#2a8a3c' );
	const n = lod ? 5 : 9;
	const spots = [];
	for ( let i = 0; i < n; i ++ ) {

		const a = r() * TAU;
		const d = Math.sqrt( r() ) * 2.2;
		const rad = rr( r, 0.32, 0.64 );
		const c = V( Math.cos( a ) * d, 0.035 + i * 0.004, Math.sin( a ) * d );
		spots.push( c );
		g.fan( c, V( rad, 0, 0 ), V( 0, 0, rad ), lod ? 7 : 11, TAU - 0.55, r() * TAU, cIn, cOut, 1, 0.012 );

	}
	if ( ! lod ) {

		const pW = C( '#fff4f6' );
		const pP = C( r() < 0.5 ? '#ff7fb6' : '#ffd9e8' );
		const core = C( '#ffd033' );
		for ( let f = 0; f < 2; f ++ ) {

			const c = spots[ f ].clone().add( V( 0.25, 0.05, 0.1 ) );
			for ( let k = 0; k < 13; k ++ ) {

				const inner = k >= 8;
				const a = ( k / ( inner ? 5 : 8 ) ) * TAU + ( inner ? 0.4 : 0 );
				g.strip( path( c, polar( a, inner ? 1.1 : 0.45 ), inner ? 0.2 : 0.3, 2, 0.25 ), ( t ) => 0.075 * Math.sin( Math.PI * cl( t * 0.9 + 0.08 ) ), sideOf( a ), {
					color: ( t ) => mixc( pW, pP, t ),
					flut: () => 0.012,
				} );

			}
			g.blob( V( c.x, c.y + 0.06, c.z ), V( 0.05, 0.05, 0.05 ), 2, 4, () => core, undefined, 0, 1 );

		}

	}
	return g;

}

/** CALAMITES — prehistoric giant horsetail: jointed trunk with whorled branches. */
export function calamites( r, lod ) {

	const g = new GB();
	const H = rr( r, 7, 12 );
	const R0 = 0.2 + H * 0.012;
	g.swayFn = ( y ) => 0.45 * cl( y / H ) ** 2;
	const nodes = Math.round( H / 0.95 );
	const lx = rr( r, - 0.5, 0.5 );
	const lz = rr( r, - 0.5, 0.5 );
	const at = ( t ) => V( lx * t * t, - 0.4 + t * ( H + 0.4 ), lz * t * t );
	const rings = lod ? 5 : nodes * 2;
	const tr = [];
	for ( let k = 0; k <= rings; k ++ ) tr.push( at( k / rings ) );
	const cA = C( '#5f9a48' );
	const cB = C( '#a9cc6c' );
	const cN = C( '#2a4a25' );
	const isNode = ( t ) => ! lod && Math.round( t * rings ) % 2 === 0;
	g.tube( tr, ( t ) => R0 * ( 1 - 0.78 * t ) * ( isNode( t ) ? 1.16 : 1 ), lod ? 5 : 8, ( t ) => ( isNode( t ) ? cN : mixc( cA, cB, t ) ), { ao: ( t ) => 0.65 + 0.35 * t } );
	const fD = C( '#3a9638' );
	const fL = C( '#aede58' );
	const nrm = V();
	for ( let k = 2; k <= nodes; k += lod ? 2 : 1 ) {

		const t = k / nodes;
		const p = at( t );
		const nb = lod ? 4 : 7;
		const len = lerp( 2.3, 0.6, t ) * rr( r, 0.85, 1.1 ) * ( lod ? 1.25 : 1 );
		for ( let j = 0; j < nb; j ++ ) {

			const a = ( j / nb ) * TAU + k * 0.5;
			const dir = polar( a, 0.6 );
			const s = len / 2;
			nrm.copy( dir ).multiplyScalar( 0.6 ).addScaledVector( UP, 0.7 ).normalize();
			g.card( p.clone().addScaledVector( dir, s ), sideOf( a ).multiplyScalar( s * 0.6 ), dir.multiplyScalar( s ), nrm, CELLS.spray, mixc( fD, fL, r() ), {
				flut: 0.05,
				ao: 0.95,
				aoBottom: 0.6,
				round: 0.2,
			} );

		}

	}
	const cone = C( '#8f6c35' );
	const tp = at( 1 );
	g.blob( V( tp.x, tp.y + 0.25, tp.z ), V( 0.13, 0.42, 0.13 ), 3, 5, () => cone );
	return g;

}

/** CYPRESS KNEES — woody cones rising from the swamp floor. */
export function knees( r, lod ) {

	const g = new GB();
	const cA = C( '#8a5c40' );
	const cB = C( '#3f281d' );
	const cT = C( '#b98562' );
	const n = lod ? 4 : 8;
	for ( let i = 0; i < n; i ++ ) {

		const a = r() * TAU;
		const d = Math.sqrt( r() ) * 1.35;
		const h = rr( r, 0.3, 1.2 );
		const r0 = rr( r, 0.09, 0.16 ) + h * 0.05;
		const x = Math.cos( a ) * d;
		const z = Math.sin( a ) * d;
		const lx = rr( r, - 0.12, 0.12 );
		const lz = rr( r, - 0.12, 0.12 );
		g.tube(
			[ V( x, - 0.6, z ), V( x + lx * 0.2, h * 0.35, z + lz * 0.2 ), V( x + lx * 0.6, h * 0.75, z + lz * 0.6 ), V( x + lx, h, z + lz ) ],
			( t, an ) => r0 * ( 1.3 - 1.0 * Math.pow( t, 1.3 ) ) * ( 1 + 0.08 * Math.sin( an * 3 + i ) ),
			lod ? 5 : 7,
			( t ) => mixc( cB, mixc( cA, cT, t ), t * 2.2 ),
			{ cap: true, capColor: cT, ao: ( t ) => 0.55 + 0.45 * t },
		);

	}
	return g;

}

/** FALLEN LOG — mossy trunk with sprouting ferns and mushrooms. */
export function fallenLog( r, lod ) {

	const g = new GB();
	const L = rr( r, 5, 8.5 );
	const R = rr( r, 0.3, 0.46 );
	const n = lod ? 3 : 6;
	const pts = [];
	const ph = r() * TAU;
	for ( let k = 0; k <= n; k ++ ) {

		const t = k / n;
		pts.push( V( ( t - 0.5 ) * L, R * 0.72 + Math.sin( t * 3 + ph ) * 0.06, Math.sin( t * 2.2 + ph ) * 0.35 ) );

	}
	const b1 = C( '#473223' );
	const b2 = C( '#6e5039' );
	const moss = C( '#5f9230' );
	const wood = C( '#d4b078' );
	const woodD = C( '#8a6a45' );
	const rad = ( t, a ) => R * ( 1 - 0.25 * t ) * ( 1 + 0.07 * Math.sin( a * 4 + t * 7 ) ) * ( 1 + ( 1 - t ) ** 6 * 0.45 );
	g.tube( pts, rad, lod ? 6 : 10, ( t, a ) => mixc( mixc( b1, b2, 0.5 + 0.5 * Math.sin( t * 20 + a * 2 ) ), moss, cl( - Math.sin( a ) * 1.7 - 0.25 ) * 0.92 ), {
		cap: true,
		capColor: wood,
		ao: () => 0.9,
	} );
	g.fan( pts[ 0 ], V( 0, R * 1.4, 0 ), V( 0, 0, R * 1.4 ), 8, TAU, 0, wood, woodD, 0 );
	if ( ! lod ) {

		const fD = C( '#3a9a34' );
		const fL = C( '#a8dc50' );
		for ( let i = 0; i < 5; i ++ ) {

			const p = pts[ 1 + ( ( r() * ( n - 1 ) ) | 0 ) ].clone();
			p.y += R * 0.7;
			const a = r() * TAU;
			const len = rr( r, 0.7, 1.15 );
			g.strip( path( p, polar( a, rr( r, 0.7, 1.2 ) ), len, 3, - 0.5 ), () => len * 0.2, sideOf( a ), {
				cell: CELLS.frond,
				color: ( t ) => mixc( fD, fL, t ),
				flut: ( t ) => 0.04 * t,
				ao: ( t ) => 0.75 + 0.25 * t,
			} );

		}
		const capC = C( '#e8553a' );
		const stemC = C( '#f3e6cf' );
		for ( let i = 0; i < 4; i ++ ) {

			const p = pts[ 1 + ( ( r() * ( n - 1 ) ) | 0 ) ].clone();
			p.y += R * 0.85;
			p.x += rr( r, - 0.4, 0.4 );
			g.tube( [ p.clone(), V( p.x, p.y + 0.14, p.z ) ], () => 0.025, 4, () => stemC );
			g.blob( V( p.x, p.y + 0.16, p.z ), V( 0.1, 0.06, 0.1 ), 2, 6, ( ny ) => ( ny > - 0.2 ? capC : stemC ) );

		}
		const s = pts[ 2 ].clone();
		g.tube( [ s, V( s.x + 0.3, s.y + 1.0, s.z + 0.5 ), V( s.x + 0.5, s.y + 1.5, s.z + 1.0 ) ], ( t ) => 0.09 * ( 1 - t ) + 0.015, 4, () => b2 );

	}
	return g;

}

/** Mossy boulder (bonus set dressing). */
export function rock( r, lod ) {

	const g = new GB();
	const a = C( '#55585a' );
	const b = C( '#92938b' );
	const moss = C( '#5f9430' );
	const tone = r();
	const col = ( ny ) => mixc( mixc( a, b, tone * 0.6 + ny * 0.4 ), moss, cl( ny * 2.4 - 1.1 ) );
	g.blob( V( 0, 0.22, 0 ), V( 1, 0.62, 0.84 ), lod ? 4 : 6, lod ? 6 : 9, col, r, 0.38 );
	if ( ! lod ) g.blob( V( 0.85, 0.05, 0.4 ), V( 0.5, 0.36, 0.45 ), 4, 7, col, r, 0.4 );
	return g;

}

/** Wildflower patch (bonus set dressing). */
export function flowers( r, lod, kind = 0 ) {

	const g = new GB();
	g.swayFn = ( y ) => 0.12 * Math.max( 0, y );
	const stem = C( '#4f9a34' );
	const core = C( '#ffd23e' );
	const petal = C( [ '#fff6e6', '#f04fa0', '#ff9a2a', '#9a6cff' ][ kind % 4 ] );
	const n = lod ? 4 : 7;
	for ( let i = 0; i < n; i ++ ) {

		const a = r() * TAU;
		const d = Math.sqrt( r() ) * 0.6;
		const h = rr( r, 0.35, 0.65 );

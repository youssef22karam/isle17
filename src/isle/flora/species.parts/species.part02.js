		const b = V( Math.cos( a ) * d, - 0.05, Math.sin( a ) * d );
		const pts = path( b, polar( r() * TAU, 1.4 ), h, 2, 0 );
		g.strip( pts, () => 0.018, sideOf( r() * TAU ), { color: () => stem, flut: ( t ) => 0.03 * t } );
		const s = rr( r, 0.08, 0.12 );
		g.fan( pts[ 2 ], V( s, rr( r, - 0.03, 0.03 ), 0 ), V( 0, rr( r, - 0.03, 0.03 ), s ), 6, TAU, 0, core, petal, 1, 0.03 );

	}
	return g;

}

// ---- the grass tuft (tree2 src/forest/grass.ts tuftGeometry): a handful of tapered, outward-leaning blades
export function tuftGeometry( blades, seed ) {

	const r = mulberry32( seed );
	const pos = new Float32Array( blades * 5 * 3 );
	const idx = new Uint16Array( blades * 9 );
	for ( let b = 0; b < blades; b ++ ) {

		const ca = r() * Math.PI * 2;
		const cd = Math.sqrt( r() ) * 0.8;
		const cx = Math.cos( ca ) * cd;
		const cz = Math.sin( ca ) * cd;
		const wa = r() * Math.PI * 2;
		const hw = rr( r, 0.1, 0.16 );
		const dx = Math.cos( wa ) * hw;
		const dz = Math.sin( wa ) * hw;
		const lean = rr( r, 0.15, 0.6 );
		const lx = Math.cos( ca + rr( r, - 0.8, 0.8 ) ) * lean;
		const lz = Math.sin( ca + rr( r, - 0.8, 0.8 ) ) * lean;
		const top = rr( r, 0.75, 1 );
		const v = [
			[ cx - dx, 0, cz - dz ],
			[ cx + dx, 0, cz + dz ],
			[ cx + lx * 0.3 - dx * 0.72, 0.5 * top, cz + lz * 0.3 - dz * 0.72 ],
			[ cx + lx * 0.3 + dx * 0.72, 0.5 * top, cz + lz * 0.3 + dz * 0.72 ],
			[ cx + lx, top, cz + lz ],
		];
		for ( let k = 0; k < 5; k ++ ) pos.set( v[ k ], ( b * 5 + k ) * 3 );
		const o = b * 5;
		idx.set( [ o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4 ], b * 9 );

	}
	return { pos, idx };

}

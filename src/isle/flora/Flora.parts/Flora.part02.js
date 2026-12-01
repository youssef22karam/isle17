			for ( let i = 0; i < a.length; i += RECORD ) {

				const r = reach * Math.max( a[ i + 3 ], a[ i + 11 ] ) + 0.25;
				const x = a[ i ], y = a[ i + 1 ], z = a[ i + 2 ];
				if ( x - r < x0b ) x0b = x - r;
				if ( x + r > x1b ) x1b = x + r;
				if ( y - r < y0b ) y0b = y - r;
				if ( y + r > y1b ) y1b = y + r;
				if ( z - r < z0b ) z0b = z - r;
				if ( z + r > z1b ) z1b = z + r;

			}

		}
		cell.bb = [ x0b, y0b, z0b, x1b, y1b, z1b ];
		return cell;

	}

	_excluded( vx, vz ) {

		for ( const x of this.exclude ) if ( Math.hypot( vx - x.x, vz - x.z ) < x.r ) return true;
		return false;

	}

	_push( recs, sp, v, rx, y, rz, e, rand ) {

		const s = SP.rr( rand, sp.scale[ 0 ], sp.scale[ 1 ] ) * ( sp.size ? sp.size( e ) : 1 );
		const tl = sp.tilt || 0;
		let yaw = rand() * TAU;
		// beach palms lean out over the sand, toward the sea (their crown's lean turned down the sea-distance slope)
		if ( sp.seaLean && e.coast > 0.25 && ( e.dsx !== 0 || e.dsz !== 0 ) ) yaw = sp.lean[ v ] - Math.atan2( - e.dsz, - e.dsx ) + ( rand() - 0.5 ) * 0.9;
		this._euler.set( ( rand() - 0.5 ) * 2 * tl, yaw, ( rand() - 0.5 ) * 2 * tl );
		this._quat.setFromEuler( this._euler );
		const q = this._quat;
		const sy = s * SP.rr( rand, 0.92, 1.1 );
		// per-plant colour: brightness and hue jitter; salt-burnt at the coast, darker olive in the swamps, cooler up high
		const b = SP.rr( rand, 0.88, 1.1 );
		let tr = b * SP.rr( rand, 0.93, 1.07 ), tg = b, tb = b * SP.rr( rand, 0.9, 1.1 );
		if ( sp.foliage ) {

			const salt = e.coast * ( 1 - e.F ) * 0.08;
			tr *= 1 + salt; tb *= 1 - salt * 1.5;
			const wet = e.marsh * 0.12;
			tr *= 1 - wet; tg *= 1 - wet * 0.6; tb *= 1 - wet * 1.2;
			const cool = sstep( 120, 360, e.h ) * 0.1;
			tr *= 1 - cool; tb *= 1 + cool * 0.5;

		}
		const key = sp.keys[ v ];
		const list = recs[ key ] || ( recs[ key ] = [] );
		list.push( rx, y - ( sp.sink || 0 ) * s, rz, sy, q.x, q.y, q.z, q.w, tr, tg, tb, s );

	}

	// ------------------------------------------------------------------------------- the buffers

	_runs( layer, camera ) {

		if ( ! camera || ! camera.projectionMatrix || ! camera.matrixWorldInverse ) return null; // no view to cull by: drawn whole
		let spans = layer.spans;
		if ( camera.isShadowCamera ) {

			// near cascades: the fine models; the far cascade: the coarse ones, the near plants' copies included
			const farCascade = camera.cascadeCount > 1 && camera.cascadeIndex === camera.cascadeCount - 1;
			if ( layer.isFar ) {

				if ( ! farCascade ) return NO_RUNS;
				spans = layer.shadowSpans || ( layer.shadowSpans = layer.spans.concat( layer.tailSpans ) );

			} else if ( farCascade ) return NO_RUNS;

		}
		if ( ! spans.length ) return NO_RUNS;
		if ( CullState.drawWhole ) {

			let a = Infinity, b = 0;
			for ( let i = 0; i < spans.length; i += 3 ) { a = Math.min( a, spans[ i + 1 ] ); b = Math.max( b, spans[ i + 1 ] + spans[ i + 2 ] ); }
			return [ a, b - a ];

		}
		const view = this.cull.view( camera );
		const slot = view.slot * 2 + ( camera.isShadowCamera ? 1 : 0 );
		return visibleRuns( spans, this.cellSet, view, layer.runs[ slot ] || ( layer.runs[ slot ] = [] ), layer.gap );

	}

	_rebuild( vx, vz ) {

		this._dirty = false;
		this._sinceRebuild = 0;
		const d = this.data;
		for ( const l of this.layerList ) {

			l.n = 0; l.w = 0; l.tailN = 0;
			l.spans.length = 0; l.tailSpans.length = 0; l.shadowSpans = null;

		}
		// the cells in range, nearest first
		const R = this.maxRadius;
		const n = Math.ceil( ( R + CELL ) / CELL );
		const list = [];
		for ( let dz = - n; dz <= n; dz ++ ) {

			for ( let dx = - n; dx <= n; dx ++ ) {

				const cx = this._ccx + dx, cz = this._ccz + dz;
				const cell = this.cells.get( cx + ',' + cz );
				if ( ! cell || cell.empty ) continue;
				const dist = Math.hypot( ( cx + 0.5 ) * CELL - vx, ( cz + 0.5 ) * CELL - vz );
				if ( dist > R + CELL ) continue;
				const bx = cx * CELL - d.offsetX, bz = cz * CELL - d.offsetZ;
				list.push( { cell, dist, bx, bz, mx: bx + CELL * 0.5, mz: bz + CELL * 0.5, jobs: [] } );

			}

		}
		list.sort( ( a, b ) => a.dist - b.dist );
		// pass 1: which layer each block of a cell goes to (fine near the eye, coarse beyond), while there is room
		let planted = 0;
		for ( const c of list ) {

			for ( const key in c.cell.recs ) {

				const sp = this.speciesOf[ key ];
				if ( c.dist - CELL * 0.72 > sp.farT ) continue;
				const all = c.cell.recs[ key ];
				const pair = this.layers[ key ];
				const layer = c.dist < sp.lodT ? pair[ 0 ] : pair[ 1 ];
				// out in the haze, where the crowns close up and shrink away, every other plant is enough
				const n = all.length / RECORD;
				const keep = 1 - 0.5 * sstep( sp.farT * 0.45, sp.farT, c.dist );
				const count = keep >= 0.999 ? n : Math.max( 1, Math.round( n * keep ) );
				const src = count === n ? all : all.subarray( 0, count * RECORD );
				if ( layer.n + count > layer.capacity ) continue;
				layer.n += count;
				c.jobs.push( layer, src );
				planted += count;

			}

		}
		// pass 2: written sector by sector round the eye (engine/CellCull.js); the near plants that cast shadows are
		// copied to the tail of their coarse twin too, which draws them into the far shadow cascade
		const order = sectorOrder( list, vx - d.offsetX, vz - d.offsetZ, CELL );
		this.cellSet.begin( list.length );
		for ( const c of list ) {

			const b = c.cell.bb;
			this.cellSet.set( c.idx, c.bx + b[ 0 ], b[ 1 ], c.bz + b[ 2 ], c.bx + b[ 3 ], b[ 4 ], c.bz + b[ 5 ] );

		}
		for ( const c of order ) {

			const jobs = c.jobs;
			for ( let j = 0; j < jobs.length; j += 2 ) {

				const layer = jobs[ j ], src = jobs[ j + 1 ], count = src.length / RECORD;
				this._copy( layer, layer.w, src, c.bx, c.bz );
				layer.spans.push( c.idx, layer.w, count );
				layer.w += count;
				const twin = layer.twin;
				if ( twin ) {

					const at = twin.n + twin.tailN;
					if ( at + count <= twin.room ) {

						this._copy( twin, at, src, c.bx, c.bz );
						twin.tailSpans.push( c.idx, at, count );
						twin.tailN += count;

					}

				}

			}
			c.jobs = null;

		}
		for ( const l of this.layerList ) this._upload( l );
		this.planted = planted;

	}

	_copy( layer, at, src, bx, bz ) {

		const dst = layer.data, base = at * RECORD;
		dst.set( src, base );
		for ( let i = base, e = base + src.length; i < e; i += RECORD ) {

			dst[ i ] += bx;
			dst[ i + 2 ] += bz;

		}

	}

	_upload( layer ) {

		const total = layer.n + layer.tailN;
		layer.geometry.instanceCount = layer.n;
		layer.mesh.visible = total > 0;
		if ( total === 0 ) return;
		if ( Array.isArray( layer.buffer.updateRanges ) ) {

			layer.buffer.updateRanges.length = 0;
			layer.buffer.updateRanges.push( { start: 0, count: total * RECORD } );

		}
		layer.buffer.needsUpdate = true;

	}

	// ------------------------------------------------------------------------------- streaming

	warm( cameraPos, budgetMs = 600 ) {

		this.update( 0, { position: cameraPos }, false, budgetMs, true );

	}

	update( dt, camera, shifting = false, budgetMs = this.tier.budget, force = false ) {

		const d = this.data, P = this.params.fields;
		P.eye.value.copy( camera.position );
		P.offset.value.set( d.offsetX, d.offsetZ );
		P.wind.value = Math.min( 2.2, Math.max( 0.3, ( G.windSpeed.value || 6 ) / 6 ) );
		if ( this.grass ) this.grass.update();
		if ( shifting ) return;

		const vx = camera.position.x + d.offsetX, vz = camera.position.z + d.offsetZ;
		const offsetMoved = d.offsetX !== this._ox || d.offsetZ !== this._oz;
		if ( offsetMoved ) {

			this._ox = d.offsetX;
			this._oz = d.offsetZ;
			this._dirty = true;

		}
		const ccx = Math.floor( vx / CELL ), ccz = Math.floor( vz / CELL );
		const moved = ccx !== this._ccx || ccz !== this._ccz;
		if ( moved || offsetMoved ) {

			this._ccx = ccx;
			this._ccz = ccz;
			this._dirty = true;
			const R = this.maxRadius + CELL;
			const n = Math.ceil( R / CELL );
			this.queue.length = 0;
			for ( let dz = - n; dz <= n; dz ++ ) {

				for ( let dx = - n; dx <= n; dx ++ ) {

					const dist = Math.hypot( dx, dz ) * CELL;
					if ( dist > R ) continue;
					const key = ( ccx + dx ) + ',' + ( ccz + dz );
					if ( ! this.cells.has( key ) ) this.queue.push( [ ccx + dx, ccz + dz, dist ] );

				}

			}
			this.queue.sort( ( a, b ) => a[ 2 ] - b[ 2 ] );
			if ( this.cells.size > 2600 ) {

				for ( const key of this.cells.keys() ) {

					const [ x, z ] = key.split( ',' ).map( Number );
					if ( Math.abs( x - ccx ) > n + 5 || Math.abs( z - ccz ) > n + 5 ) this.cells.delete( key );

				}

			}

		}
		const t0 = performance.now();
		while ( this.queue.length && performance.now() - t0 < budgetMs ) {

			const [ cx, cz ] = this.queue.shift();
			const cell = this._generate( cx, cz );
			if ( ! cell ) continue; // its island is not raised yet: asked for again when the eye next moves
			this.cells.set( cx + ',' + cz, cell );
			if ( ! cell.empty ) this._dirty = true;

		}
		this._sinceRebuild ++;
		// re-sorted as soon as the near ring is in (or at once when nothing new was needed), and every 18 frames
		// while a long way of new ground streams in
		if ( this._dirty && ( force || offsetMoved || ! this.queue.length || this._sinceRebuild >= 18 ) ) this._rebuild( vx, vz );

	}

	stats() {

		return { planted: this.planted, cells: this.cells.size, pending: this.queue.length };

	}

}

// ----------------------------------------------------------------------------------------------- grass

// tree2's grass: two wrapped grids of tufts that follow the eye (dense near layer, a sparse wide-bladed far
// layer), rooted and thinned on the GPU from the terrain's own maps — two draw calls, no CPU work per frame.
class FloraGrass {

	constructor( { scene, module, terrainGPU, tier, params } ) {

		this.params = params;
		this.material = createGrassMaterial( module, terrainGPU );
		params.fields.grassDensity.value = tier.grass.density;
		const g = tier.grass;
		// extents divide the 256 m floating-origin step, so a shift lands every tuft back on its own spot
		this.near = this._layer( scene, g.near, 6, 64, 0.78, 0.36, [ 25, 32, - 1, 0 ], 5 );
		this.far = this._layer( scene, g.far, 4, 256, 0.78, 1.55, [ 96, 124, 19, 30 ], 9 );

	}

	_layer( scene, n, blades, extent, bladeH, bladeW, fade, seed ) {

		const t = SP.tuftGeometry( blades, seed );
		const geometry = new InstancedBufferGeometry();
		geometry.setAttribute( 'position', new Float32BufferAttribute( t.pos, 3 ) );
		geometry.setIndex( Array.from( t.idx ) );
		const off = new Float32Array( n * n * 4 );
		const r = SP.mulberry32( seed + 99 );
		for ( let j = 0; j < n; j ++ ) {

			for ( let i = 0; i < n; i ++ ) {

				const k = ( j * n + i ) * 4;
				off[ k ] = ( i + r() ) / n;
				off[ k + 1 ] = r();
				off[ k + 2 ] = ( j + r() ) / n;
				off[ k + 3 ] = r();

			}

		}
		const buffer = new InstancedInterleavedBuffer( off, 4 );
		geometry.setAttribute( 'aOffset', new InterleavedBufferAttribute( buffer, 4, 0 ) );
		geometry.instanceCount = n * n;
		buffer.needsUpdate = true;
		const mesh = new Mesh( geometry, this.material );
		mesh.name = 'flora grass ' + extent;
		mesh.frustumCulled = false;
		mesh.castShadow = false;
		mesh.receiveShadow = true;
		mesh.staticVelocity = true;
		mesh.layers.set( LAYERS.OPAQUE );
		mesh.renderOrder = - 20;
		mesh.drawParams = [ extent, bladeH, bladeW, fade[ 0 ], fade[ 1 ], fade[ 2 ], fade[ 3 ] ];
		scene.add( mesh );
		return mesh;

	}

	update() {}

}

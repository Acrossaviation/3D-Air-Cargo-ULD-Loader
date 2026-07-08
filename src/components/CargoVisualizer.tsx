import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { UldType, PlacedBox, CargoUnit } from '../types';
import { formatNumber } from '../data/ulds';
import { Play, Pause, RotateCcw, ZoomIn, ZoomOut, Compass, Eye, Info, Grid3X3, Layers } from 'lucide-react';

interface VisualizerProps {
  uld: UldType;
  placedBoxes: PlacedBox[];
  cog: { x: number; y: number; z: number; stabilityScore: string };
  unit: CargoUnit;
}

export interface CargoVisualizerRef {
  getImages: (customUld?: UldType, customPlacedBoxes?: PlacedBox[]) => { iso: string; top: string; front: string; side: string };
}

const CargoVisualizer = forwardRef<CargoVisualizerRef, VisualizerProps>(
  ({ uld, placedBoxes, cog, unit }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const topCanvasRef = useRef<HTMLCanvasElement>(null);
    const frontCanvasRef = useRef<HTMLCanvasElement>(null);
    const sideCanvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // View layout tabs
    const [viewMode, setViewMode] = useState<'interactive' | 'multiview'>('interactive');

    // Responsive dimensions tracked via ResizeObserver
    const [dimensions, setDimensions] = useState({ width: 600, height: 450 });

    // Rotation angles (radians)
    const [yaw, setYaw] = useState<number>(-0.6); // Horizontal rotation
    const [pitch, setPitch] = useState<number>(0.45); // Vertical rotation
    const [zoom, setZoom] = useState<number>(0.95); // Zoom multiplier
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [currentStep, setCurrentStep] = useState<number>(placedBoxes.length);
    const [hoveredBox, setHoveredBox] = useState<PlacedBox | null>(null);

    // Drag interaction states
    const isDragging = useRef<boolean>(false);
    const lastMousePos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

    // Set up ResizeObserver to perfectly adapt canvas sizing
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const resizeObserver = new ResizeObserver((entries) => {
        if (!entries || entries.length === 0) return;
        const { width, height } = entries[0].contentRect;
        setDimensions({
          width: Math.max(width, 100),
          height: Math.max(height, 300),
        });
      });

      resizeObserver.observe(container);
      return () => {
        resizeObserver.disconnect();
      };
    }, []);

    // Update step count when boxes list changes
    useEffect(() => {
      setCurrentStep(placedBoxes.length);
    }, [placedBoxes]);

    // Handle Loading Sequence Animation Playback
    useEffect(() => {
      let timer: NodeJS.Timeout;
      if (isPlaying) {
        if (currentStep >= placedBoxes.length) {
          setCurrentStep(0);
        }
        timer = setInterval(() => {
          setCurrentStep((prev) => {
            if (prev >= placedBoxes.length) {
              setIsPlaying(false);
              return prev;
            }
            return prev + 1;
          });
        }, 800);
      }
      return () => clearInterval(timer);
    }, [isPlaying, currentStep, placedBoxes]);

    // Core Canvas Drawing Logic (reusable across onscreen and offscreen rendering)
    const drawSceneOnContext = (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      viewYaw: number,
      viewPitch: number,
      viewZoom: number,
      selectedBoxId: string | null,
      customStep: number,
      isHighResExport = false,
      overrideUld?: UldType,
      overridePlacedBoxes?: PlacedBox[]
    ) => {
      const activeUld = overrideUld || uld;
      const activePlacedBoxes = overridePlacedBoxes || placedBoxes;

      // Clear Canvas with sleek, aerospace console dark blue backdrop or high-contrast clean white for print
      ctx.fillStyle = isHighResExport ? '#F8FAFC' : '#0F172A'; // beautiful deep dark slate or light print grey
      ctx.fillRect(0, 0, width, height);

      // Auto-calculate optimal scaling base factor
      const uldSizeMax = Math.max(activeUld.baseWidth, activeUld.baseLength, activeUld.maxHeight);
      // Give a tiny bit more margin for offscreen high-res exports
      const fitFactor = isHighResExport ? 0.8 : 0.88;
      const baseScale = (Math.min(width, height) / uldSizeMax) * fitFactor * viewZoom;

      const project = (x: number, y: number, z: number) => {
        // Shift right slightly on interactive screen to clear space for the top-left specs card
        const offsetRight = (!isHighResExport && viewMode === 'interactive') ? Math.min(width * 0.08, 45) : 0;
        const centerX = width / 2 + offsetRight;
        
        // Shift down slightly on interactive screen to clear space for the top-left specs card
        const offsetDown = (!isHighResExport && viewMode === 'interactive') ? 50 : (isHighResExport ? 10 : 25);
        const centerY = height / 2 + offsetDown;

        const cx = x - activeUld.baseWidth / 2;
        const cy = y - activeUld.maxHeight / 2;
        const cz = z - activeUld.baseLength / 2;

        const x1 = cx * Math.cos(viewYaw) - cz * Math.sin(viewYaw);
        const z1 = cx * Math.sin(viewYaw) + cz * Math.cos(viewYaw);
        const y2 = cy * Math.cos(viewPitch) - z1 * Math.sin(viewPitch);
        const z2 = cy * Math.sin(viewPitch) + z1 * Math.cos(viewPitch);

        return {
          screenX: centerX + x1 * baseScale,
          screenY: centerY - y2 * baseScale,
          depth: z2,
        };
      };

      const drawLine = (
        p1: { screenX: number; screenY: number },
        p2: { screenX: number; screenY: number },
        color: string,
        lineWidth = 1,
        isDashed = false
      ) => {
        ctx.beginPath();
        ctx.moveTo(p1.screenX, p1.screenY);
        ctx.lineTo(p2.screenX, p2.screenY);
        if (isDashed) {
          ctx.setLineDash([4, 4]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      };

      // Draw floor grid for depth and alignment clarity
      const drawFloorGrid = () => {
        const step = 20; // 20cm intervals
        const bw = activeUld.baseWidth;
        const bl = activeUld.baseLength;

        ctx.lineWidth = 0.5;
        ctx.strokeStyle = isHighResExport ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';

        // Lines parallel to Length (constant X)
        for (let x = 0; x <= bw; x += step) {
          const pStart = project(x, 0, 0);
          const pEnd = project(x, 0, bl);
          ctx.beginPath();
          ctx.moveTo(pStart.screenX, pStart.screenY);
          ctx.lineTo(pEnd.screenX, pEnd.screenY);
          ctx.stroke();
        }

        // Lines parallel to Width (constant Z)
        for (let z = 0; z <= bl; z += step) {
          const pStart = project(0, 0, z);
          const pEnd = project(bw, 0, z);
          ctx.beginPath();
          ctx.moveTo(pStart.screenX, pStart.screenY);
          ctx.lineTo(pEnd.screenX, pEnd.screenY);
          ctx.stroke();
        }
      };

      // Draw ULD wireframe frame base and contour boundaries
      const drawUldWireframe = (isBack: boolean) => {
        const bw = activeUld.baseWidth;
        const bl = activeUld.baseLength;
        const mh = activeUld.maxHeight;

        const corners = [
          { x: 0, y: 0, z: 0 },
          { x: bw, y: 0, z: 0 },
          { x: bw, y: 0, z: bl },
          { x: 0, y: 0, z: bl },
          { x: 0, y: mh, z: 0 },
          { x: bw, y: mh, z: 0 },
          { x: bw, y: mh, z: bl },
          { x: 0, y: mh, z: bl },
        ].map((c) => ({ ...c, ...project(c.x, c.y, c.z) }));

        // Categorize lines based on depth to render "back" and "front" correctly
        const lineGroup = [
          [0, 1], [1, 2], [2, 3], [3, 0], // Base Ring
          [4, 5], [5, 6], [6, 7], [7, 4], // Top Ring
          [0, 4], [1, 5], [2, 6], [3, 7], // Vertical Pillars
        ];

        lineGroup.forEach(([i1, i2]) => {
          const c1 = corners[i1];
          const c2 = corners[i2];
          const avgDepth = (c1.depth + c2.depth) / 2;

          const passesFilter = isBack ? avgDepth < 0 : avgDepth >= 0;
          if (passesFilter) {
            drawLine(
              c1,
              c2,
              isBack 
                ? (isHighResExport ? 'rgba(0, 0, 0, 0.15)' : 'rgba(255, 255, 255, 0.12)') 
                : (isHighResExport ? '#475569' : 'rgba(6, 182, 212, 0.45)'), // dark slate for high-res export, cyan for screen
              isBack ? 1 : 1.5,
              isBack
            );
          }
        });

        // Render sloped ULD Container panel overlays or contours
        if (uld.contour && uld.contour.type !== 'none' && !isBack) {
          ctx.fillStyle = isHighResExport ? 'rgba(71, 85, 105, 0.03)' : 'rgba(6, 182, 212, 0.03)'; // translucent filler
          ctx.strokeStyle = isHighResExport ? '#475569' : 'rgba(6, 182, 212, 0.5)'; // clean contour line
          ctx.lineWidth = 1.5;

          if (uld.contour.type === 'slope-side') {
            const baseHeight = uld.contour.slopeStartHeight;
            const topW = uld.contour.topWidth;

            // Draw the overhang envelope
            const pLeftBase = project(0, 0, 0);
            const pLeftTop = project(0, mh, 0);
            const pSlopeStart = project(bw, baseHeight, 0);
            const pWingTop = project(topW, mh, 0);

            ctx.beginPath();
            ctx.moveTo(pLeftBase.screenX, pLeftBase.screenY);
            ctx.lineTo(pSlopeStart.screenX, pSlopeStart.screenY);
            ctx.lineTo(pWingTop.screenX, pWingTop.screenY);
            ctx.lineTo(pLeftTop.screenX, pLeftTop.screenY);
            ctx.closePath();
            ctx.stroke();
          } else if (uld.contour.type === 'double-slope') {
            const startH = uld.contour.slopeStartHeight;
            const topW = uld.contour.topWidth;
            const dx = (bw - topW) / 2;

            const pLBottom = project(0, 0, 0);
            const pLSlope = project(0, startH, 0);
            const pLTop = project(dx, mh, 0);
            const pRTop = project(bw - dx, mh, 0);
            const pRSlope = project(bw, startH, 0);
            const pRBottom = project(bw, 0, 0);

            ctx.beginPath();
            ctx.moveTo(pLBottom.screenX, pLBottom.screenY);
            ctx.lineTo(pLSlope.screenX, pLSlope.screenY);
            ctx.lineTo(pLTop.screenX, pLTop.screenY);
            ctx.lineTo(pRTop.screenX, pRTop.screenY);
            ctx.lineTo(pRSlope.screenX, pRSlope.screenY);
            ctx.lineTo(pRBottom.screenX, pRBottom.screenY);
            ctx.closePath();
            ctx.stroke();
          }
        }
      };

      // Shaded cuboid box with linear gradient shading and realistic lashing webbing strap accents
      const drawBox = (box: PlacedBox, isSelected = false) => {
        const { x, y, z, w, h, l, color, sequence } = box;

        // 8 Corners of the cuboid
        const vertices = [
          { x: x, y: y, z: z },         // 0: back-bottom-left
          { x: x + w, y: y, z: z },     // 1: back-bottom-right
          { x: x + w, y: y, z: z + l }, // 2: front-bottom-right
          { x: x, y: y, z: z + l },     // 3: front-bottom-left
          { x: x, y: y + h, z: z },     // 4: back-top-left
          { x: x + w, y: y + h, z: z }, // 5: back-top-right
          { x: x + w, y: y + h, z: z + l }, // 6: front-top-right
          { x: x, y: y + h, z: z + l }, // 7: front-top-left
        ].map((v) => ({ ...v, ...project(v.x, v.y, v.z) }));

        // 6 Faces defined by vertex indices
        const faces = [
          { indices: [4, 5, 6, 7], name: 'top', shade: 1.15 },    // Top face (brightest)
          { indices: [0, 1, 5, 4], name: 'back', shade: 0.75 },    // Back face
          { indices: [1, 2, 6, 5], name: 'right', shade: 0.9 },   // Right face
          { indices: [2, 3, 7, 6], name: 'front', shade: 1.05 },   // Front face (standard)
          { indices: [3, 0, 4, 7], name: 'left', shade: 0.8 },    // Left face
          { indices: [0, 3, 2, 1], name: 'bottom', shade: 0.55 },  // Bottom face (darkest)
        ];

        // Sort faces by average depth so faces in back of the box are filled before front faces
        const projectedFaces = faces.map((f) => {
          const depth = f.indices.reduce((sum, idx) => sum + vertices[idx].depth, 0) / 4;
          return { ...f, depth };
        });
        projectedFaces.sort((a, b) => a.depth - b.depth);

        // Render faces
        projectedFaces.forEach((f) => {
          ctx.beginPath();
          const start = vertices[f.indices[0]];
          ctx.moveTo(start.screenX, start.screenY);
          for (let i = 1; i < f.indices.length; i++) {
            const pt = vertices[f.indices[i]];
            ctx.lineTo(pt.screenX, pt.screenY);
          }
          ctx.closePath();

          // Create high-resolution volume gradient
          const grad = ctx.createLinearGradient(
            vertices[f.indices[0]].screenX,
            vertices[f.indices[0]].screenY,
            vertices[f.indices[2]].screenX,
            vertices[f.indices[2]].screenY
          );
          const baseColor = getShadedColor(color, f.shade, isSelected);
          const darkerColor = getShadedColor(color, f.shade * 0.78, isSelected);
          grad.addColorStop(0, baseColor);
          grad.addColorStop(1, darkerColor);
          ctx.fillStyle = grad;
          ctx.fill();

          // Draw solid wire outline for crisp box separation
          ctx.strokeStyle = isSelected ? '#06B6D4' : 'rgba(15, 23, 42, 0.45)';
          ctx.lineWidth = isSelected ? 2.5 : 1.0;
          ctx.stroke();

          // Bevel / light inner reflection edge lines for premium 3D look
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.lineWidth = 0.8;
          ctx.stroke();

          // Render realistic box seam and packaging tape
          if (f.name === 'top') {
            const pLeftMid = project(x, y + h, z + l / 2);
            const pRightMid = project(x + w, y + h, z + l / 2);

            // Translucent plastic packing tape
            ctx.strokeStyle = 'rgba(120, 113, 108, 0.18)';
            ctx.lineWidth = Math.max(5, baseScale * (l / 16));
            ctx.beginPath();
            ctx.moveTo(pLeftMid.screenX, pLeftMid.screenY);
            ctx.lineTo(pRightMid.screenX, pRightMid.screenY);
            ctx.stroke();

            // Center flap slit
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(pLeftMid.screenX, pLeftMid.screenY);
            ctx.lineTo(pRightMid.screenX, pRightMid.screenY);
            ctx.stroke();
          } else if (f.name === 'front') {
            const pTopMid = project(x + w / 2, y + h, z + l);
            const pBottomMid = project(x + w / 2, y, z + l);

            // Translucent plastic packing tape
            ctx.strokeStyle = 'rgba(120, 113, 108, 0.18)';
            ctx.lineWidth = Math.max(5, baseScale * (w / 16));
            ctx.beginPath();
            ctx.moveTo(pTopMid.screenX, pTopMid.screenY);
            ctx.lineTo(pBottomMid.screenX, pBottomMid.screenY);
            ctx.stroke();

            // Center flap slit
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(pTopMid.screenX, pTopMid.screenY);
            ctx.lineTo(pBottomMid.screenX, pBottomMid.screenY);
            ctx.stroke();
          }

          // Warning stripes for Hazmat/DG
          if (box.hazardClass && box.hazardClass !== 'none' && f.name === 'top') {
            ctx.save();
            ctx.clip(); // Clip stripes to top face polygon
            ctx.strokeStyle = 'rgba(234, 179, 8, 0.8)'; // Bright hazard yellow stripes
            ctx.lineWidth = 4;
            ctx.setLineDash([4, 6]);
            ctx.beginPath();
            ctx.moveTo(vertices[4].screenX - 100, vertices[4].screenY - 100);
            ctx.lineTo(vertices[6].screenX + 100, vertices[6].screenY + 100);
            ctx.stroke();
            ctx.restore();
          }

          // Visualise Lashing cargo securing tie-down straps on top & front faces!
          if (f.name === 'top' || f.name === 'front') {
            ctx.strokeStyle = 'rgba(234, 179, 8, 0.35)'; // gold translucent lashing band
            ctx.lineWidth = isHighResExport ? 3 : 1.8;
            ctx.setLineDash([]);
            ctx.beginPath();
            if (f.name === 'top') {
              // Strap going from middle left-to-right
              ctx.moveTo(
                vertices[4].screenX + (vertices[7].screenX - vertices[4].screenX) / 2,
                vertices[4].screenY + (vertices[7].screenY - vertices[4].screenY) / 2
              );
              ctx.lineTo(
                vertices[5].screenX + (vertices[6].screenX - vertices[5].screenX) / 2,
                vertices[5].screenY + (vertices[6].screenY - vertices[5].screenY) / 2
              );
            } else {
              // Strap going from middle top-to-bottom
              ctx.moveTo(
                vertices[7].screenX + (vertices[6].screenX - vertices[7].screenX) / 2,
                vertices[7].screenY + (vertices[6].screenY - vertices[7].screenY) / 2
              );
              ctx.lineTo(
                vertices[3].screenX + (vertices[2].screenX - vertices[3].screenX) / 2,
                vertices[3].screenY + (vertices[2].screenY - vertices[3].screenY) / 2
              );
            }
            ctx.stroke();
          }
        });

        // Write Sequence Label inside a crisp circle badge
        const topCenter = project(x + w / 2, y + h, z + l / 2);
        const minFaceSize = baseScale * Math.min(w, l);
        if (minFaceSize > (isHighResExport ? 8 : 14)) {
          const badgeRadius = isHighResExport ? 10 : 8;
          ctx.beginPath();
          ctx.arc(topCenter.screenX, topCenter.screenY, badgeRadius, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
          ctx.lineWidth = 0.8;
          ctx.stroke();

          ctx.fillStyle = '#0F172A';
          ctx.font = `bold ${isHighResExport ? '13px' : '10px'} monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${sequence}`, topCenter.screenX, topCenter.screenY);
        }
      };

      // Shaded hex parsing helper
      const getShadedColor = (hex: string, factor: number, isSel: boolean): string => {
        if (isSel) return 'rgba(6, 182, 212, 0.9)'; // glowing cyan-500
        hex = hex.replace(/^\s*#|\s*$/g, '');
        if (hex.length === 3) hex = hex.replace(/(.)/g, '$1$1');
        let r = parseInt(hex.substr(0, 2), 16);
        let g = parseInt(hex.substr(2, 2), 16);
        let b = parseInt(hex.substr(4, 2), 16);

        r = Math.min(255, Math.max(0, Math.round(r * factor)));
        g = Math.min(255, Math.max(0, Math.round(g * factor)));
        b = Math.min(255, Math.max(0, Math.round(b * factor)));

        return `rgba(${r}, ${g}, ${b}, 0.88)`;
      };

      // Balance Center of Gravity (CoG) indicator bob
      const drawCenterOfGravity = () => {
        const idealX = uld.baseWidth / 2;
        const idealZ = uld.baseLength / 2;

        const actX = idealX + cog.x;
        const actY = cog.y;
        const actZ = idealZ + cog.z;

        const pFloorIdeal = project(idealX, 0, idealZ);
        const pFloorAct = project(actX, 0, actZ);
        const pCog3D = project(actX, actY, actZ);

        // Ideal center (green ellipse target on deck floor)
        ctx.beginPath();
        ctx.ellipse(pFloorIdeal.screenX, pFloorIdeal.screenY, 8, 4, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Vertical projection vector string
        drawLine(pFloorAct, pCog3D, '#F59E0B', 1.2, true);

        // Dynamic status color
        const scoreColor =
          cog.stabilityScore === 'stable'
            ? '#10B981'
            : cog.stabilityScore === 'caution'
            ? '#F59E0B'
            : '#EF4444';

        // 3D Spherical center bob
        ctx.beginPath();
        ctx.arc(pCog3D.screenX, pCog3D.screenY, 5, 0, Math.PI * 2);
        ctx.fillStyle = scoreColor;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Floating alignment ring
        ctx.beginPath();
        ctx.ellipse(pCog3D.screenX, pCog3D.screenY, 12, 6, 0, 0, Math.PI * 2);
        ctx.strokeStyle = scoreColor;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Side hair crosshairs
        drawLine(
          { screenX: pCog3D.screenX - 10, screenY: pCog3D.screenY },
          { screenX: pCog3D.screenX + 10, screenY: pCog3D.screenY },
          'rgba(255, 255, 255, 0.45)',
          1
        );
      };

      // Draw soft ambient drop shadows under each packed container
      const drawGroundShadows = (visibleBoxes: PlacedBox[]) => {
        ctx.fillStyle = isHighResExport ? 'rgba(15, 23, 42, 0.08)' : 'rgba(2, 6, 23, 0.28)';
        visibleBoxes.forEach((box) => {
          const { x, z, w, l } = box;
          const p0 = project(x, 0, z);
          const p1 = project(x + w, 0, z);
          const p2 = project(x + w, 0, z + l);
          const p3 = project(x, 0, z + l);

          ctx.beginPath();
          ctx.moveTo(p0.screenX, p0.screenY);
          ctx.lineTo(p1.screenX, p1.screenY);
          ctx.lineTo(p2.screenX, p2.screenY);
          ctx.lineTo(p3.screenX, p3.screenY);
          ctx.closePath();
          ctx.fill();
        });
      };

      // Draw high-visibility elastic cargo net overlay wrapping around the stack
      const drawSecuringCargoNet = (visibleBoxes: PlacedBox[]) => {
        if (visibleBoxes.length === 0) return;

        let minX = activeUld.baseWidth, maxX = 0;
        let minY = activeUld.maxHeight, maxY = 0;
        let minZ = activeUld.baseLength, maxZ = 0;

        visibleBoxes.forEach((b) => {
          minX = Math.min(minX, b.x);
          maxX = Math.max(maxX, b.x + b.w);
          minY = Math.min(minY, b.y);
          maxY = Math.max(maxY, b.y + b.h);
          minZ = Math.min(minZ, b.z);
          maxZ = Math.max(maxZ, b.z + b.l);
        });

        // Web structure style: high-tech aviation safety cyan/amber webbing cords
        ctx.strokeStyle = isHighResExport ? 'rgba(71, 85, 105, 0.16)' : 'rgba(6, 182, 212, 0.32)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash([3, 4]);

        const steps = 6;
        for (let i = 0; i <= steps; i++) {
          const r = i / steps;

          // Lengthwise wrap cords
          const pL0 = project(minX, minY + (maxY - minY) * r, minZ);
          const pL1 = project(maxX, minY + (maxY - minY) * r, maxZ);
          ctx.beginPath();
          ctx.moveTo(pL0.screenX, pL0.screenY);
          ctx.lineTo(pL1.screenX, pL1.screenY);
          ctx.stroke();

          // Crosswise wrap cords
          const pC0 = project(minX + (maxX - minX) * r, maxY, minZ);
          const pC1 = project(minX + (maxX - minX) * r, 0, maxZ);
          ctx.beginPath();
          ctx.moveTo(pC0.screenX, pC0.screenY);
          ctx.lineTo(pC1.screenX, pC1.screenY);
          ctx.stroke();
        }

        ctx.setLineDash([]);
      };

      // Execution steps
      drawFloorGrid();
      const visibleBoxes = activePlacedBoxes.slice(0, customStep);
      drawGroundShadows(visibleBoxes);
      drawUldWireframe(true);

      const boxesWithDepth = visibleBoxes.map((box) => {
        const proj = project(box.x + box.w / 2, box.y + box.h / 2, box.z + box.l / 2);
        return { box, depth: proj.depth };
      });
      // Sort painters depth: furthest first
      boxesWithDepth.sort((a, b) => b.depth - a.depth);

      boxesWithDepth.forEach(({ box }) => {
        const isSel = selectedBoxId === box.id;
        drawBox(box, isSel);
      });

      drawUldWireframe(false);
      drawSecuringCargoNet(visibleBoxes);

      // Removed Center of Gravity projection bob drawing to comply with liability safeguards.
    };

    // Capture dynamic high-resolution canvases offscreen on demand (imperative API for print)
    useImperativeHandle(ref, () => ({
      getImages: (customUld?: UldType, customPlacedBoxes?: PlacedBox[]) => {
        const offscreen = document.createElement('canvas');
        // Render in high DPI factor (2x density)
        offscreen.width = 720 * 2;
        offscreen.height = 540 * 2;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return { iso: '', top: '', front: '', side: '' };
        ctx.scale(2, 2);

        const targetUld = customUld || uld;
        const targetBoxes = customPlacedBoxes || placedBoxes;
        const targetStep = customPlacedBoxes ? customPlacedBoxes.length : currentStep;

        // 1. Isometric 3D View
        drawSceneOnContext(ctx, 720, 540, yaw, pitch, zoom, null, targetStep, true, targetUld, targetBoxes);
        const iso = offscreen.toDataURL('image/png');

        // 2. Top View (90deg pitch, 0deg yaw)
        drawSceneOnContext(ctx, 720, 540, 0, Math.PI / 2, 0.95, null, targetStep, true, targetUld, targetBoxes);
        const top = offscreen.toDataURL('image/png');

        // 3. Front View (0deg pitch, 0deg yaw)
        drawSceneOnContext(ctx, 720, 540, 0, 0, 0.95, null, targetStep, true, targetUld, targetBoxes);
        const front = offscreen.toDataURL('image/png');

        // 4. Side View (0deg pitch, 90deg yaw)
        drawSceneOnContext(ctx, 720, 540, Math.PI / 2, 0, 0.95, null, targetStep, true, targetUld, targetBoxes);
        const side = offscreen.toDataURL('image/png');

        return { iso, top, front, side };
      },
    }));

    // Primary Interactive view rendering effect
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = viewMode === 'interactive' ? dimensions.width : Math.floor((dimensions.width - 4) / 2);
      const height = viewMode === 'interactive' ? dimensions.height : Math.floor((dimensions.height - 4) / 2);
      canvas.width = width * window.devicePixelRatio;
      canvas.height = height * window.devicePixelRatio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

      drawSceneOnContext(ctx, width, height, yaw, pitch, zoom, hoveredBox?.id || null, currentStep, false);
    }, [uld, placedBoxes, yaw, pitch, zoom, currentStep, hoveredBox, cog, dimensions, viewMode]);

    // Secondary static ortho views rendering effect (Active when in Multiview mode)
    useEffect(() => {
      if (viewMode !== 'multiview') return;

      const w = Math.floor((dimensions.width - 4) / 2);
      const h = Math.floor((dimensions.height - 4) / 2);

      // Render Top View
      const topC = topCanvasRef.current;
      if (topC) {
        const ctx = topC.getContext('2d');
        if (ctx) {
          topC.width = w * window.devicePixelRatio;
          topC.height = h * window.devicePixelRatio;
          topC.style.width = `${w}px`;
          topC.style.height = `${h}px`;
          ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
          drawSceneOnContext(ctx, w, h, 0, Math.PI / 2, 0.95, null, currentStep, false);
        }
      }

      // Render Front View
      const frontC = frontCanvasRef.current;
      if (frontC) {
        const ctx = frontC.getContext('2d');
        if (ctx) {
          frontC.width = w * window.devicePixelRatio;
          frontC.height = h * window.devicePixelRatio;
          frontC.style.width = `${w}px`;
          frontC.style.height = `${h}px`;
          ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
          drawSceneOnContext(ctx, w, h, 0, 0, 0.95, null, currentStep, false);
        }
      }

      // Render Side View
      const sideC = sideCanvasRef.current;
      if (sideC) {
        const ctx = sideC.getContext('2d');
        if (ctx) {
          sideC.width = w * window.devicePixelRatio;
          sideC.height = h * window.devicePixelRatio;
          sideC.style.width = `${w}px`;
          sideC.style.height = `${h}px`;
          ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
          drawSceneOnContext(ctx, w, h, Math.PI / 2, 0, 0.95, null, currentStep, false);
        }
      }
    }, [viewMode, uld, placedBoxes, currentStep, cog, dimensions]);

    // Handle Drag-to-Rotate mouse controls on the interactive canvas
    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
      isDragging.current = true;
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const width = viewMode === 'interactive' ? dimensions.width : Math.floor((dimensions.width - 4) / 2);
      const height = viewMode === 'interactive' ? dimensions.height : Math.floor((dimensions.height - 4) / 2);

      const project = (x: number, y: number, z: number) => {
        const offsetRight = (viewMode === 'interactive') ? Math.min(width * 0.08, 45) : 0;
        const centerX = width / 2 + offsetRight;
        const offsetDown = (viewMode === 'interactive') ? 50 : 25;
        const centerY = height / 2 + offsetDown;
        const uldSizeMax = Math.max(uld.baseWidth, uld.baseLength, uld.maxHeight);
        const baseScale = (Math.min(width, height) / uldSizeMax) * 0.88 * zoom;

        const cx = x - uld.baseWidth / 2;
        const cy = y - uld.maxHeight / 2;
        const cz = z - uld.baseLength / 2;

        const x1 = cx * Math.cos(yaw) - cz * Math.sin(yaw);
        const z1 = cx * Math.sin(yaw) + cz * Math.cos(yaw);
        const y2 = cy * Math.cos(pitch) - z1 * Math.sin(pitch);
        const z2 = cy * Math.sin(pitch) + z1 * Math.cos(pitch);

        return {
          screenX: centerX + x1 * baseScale,
          screenY: centerY - y2 * baseScale,
          depth: z2,
        };
      };

      if (isDragging.current) {
        const dx = e.clientX - lastMousePos.current.x;
        const dy = e.clientY - lastMousePos.current.y;

        setYaw((prev) => prev + dx * 0.01);
        setPitch((prev) => Math.max(-0.2, Math.min(1.2, prev - dy * 0.01)));

        lastMousePos.current = { x: e.clientX, y: e.clientY };
      } else {
        // Hover coordinate tracking to highlight boxes
        const visibleBoxes = placedBoxes.slice(0, currentStep);
        const boxesWithDepth = visibleBoxes.map((box) => {
          const proj = project(box.x + box.w / 2, box.y + box.h / 2, box.z + box.l / 2);
          return { box, depth: proj.depth };
        });
        boxesWithDepth.sort((a, b) => a.depth - b.depth);

        let foundHoveredBox: PlacedBox | null = null;
        for (const { box } of boxesWithDepth) {
          const { x, y, z, w, h, l } = box;
          const vertices = [
            { x, y, z },
            { x: x + w, y, z },
            { x: x + w, y, z: z + l },
            { x, y: z + l },
            { x, y: y + h, z },
            { x: x + w, y: y + h, z },
            { x: x + w, y: y + h, z: z + l },
            { x, y: y + h, z: z + l },
          ].map((v) => project(v.x, v.y, v.z));

          const xs = vertices.map((v) => v.screenX);
          const ys = vertices.map((v) => v.screenY);
          const minX = Math.min(...xs);
          const maxX = Math.max(...xs);
          const minY = Math.min(...ys);
          const maxY = Math.max(...ys);

          if (mouseX >= minX && mouseX <= maxX && mouseY >= minY && mouseY <= maxY) {
            foundHoveredBox = box;
            break;
          }
        }

        if (hoveredBox?.id !== foundHoveredBox?.id) {
          setHoveredBox(foundHoveredBox);
        }
      }
    };

    const handleMouseUpOrLeave = () => {
      isDragging.current = false;
    };

    const setCameraPreset = (angle: 'iso' | 'top' | 'front' | 'side') => {
      setViewMode('interactive'); // Reset back to interactive tab to change angle
      if (angle === 'iso') {
        setYaw(-0.6);
        setPitch(0.45);
      } else if (angle === 'top') {
        setYaw(0);
        setPitch(Math.PI / 2);
      } else if (angle === 'front') {
        setYaw(0);
        setPitch(0);
      } else if (angle === 'side') {
        setYaw(Math.PI / 2);
        setPitch(0);
      }
    };

    // Calculate physical pallet footprint dimensions, used space, and leftover clearance
    const usedW = placedBoxes.reduce((max, box) => Math.max(max, box.x + box.w), 0);
    const usedH = placedBoxes.reduce((max, box) => Math.max(max, box.y + box.h), 0);
    const usedL = placedBoxes.reduce((max, box) => Math.max(max, box.z + box.l), 0);

    const leftoverW = Math.max(0, uld.baseWidth - usedW);
    const leftoverH = Math.max(0, uld.maxHeight - usedH);
    const leftoverL = Math.max(0, uld.baseLength - usedL);

    const toUnit = (valCm: number) => {
      if (unit === 'metric') {
        return `${Math.round(valCm)} cm`;
      } else {
        return `${Math.round(valCm / 2.54)} in`;
      }
    };

    return (
      <div id="visualizer-card" className="bg-[#1E293B] border border-slate-700/80 rounded-xl overflow-hidden shadow-2xl flex flex-col h-full text-slate-100">
        
        {/* Header Tabs */}
        <div className="bg-[#1E293B]/90 border-b border-slate-700/80 px-5 py-3 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-cyan-950 rounded text-cyan-400 border border-cyan-800/50">
              <Eye className="w-4 h-4 text-cyan-400" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">High-Res Loading Visualizer</h3>
              <p className="text-[11px] text-slate-400 font-mono">
                Interactive rotating 3D model & static multi-angle plans
              </p>
            </div>
          </div>

          {/* Tab Selector Buttons */}
          <div className="flex bg-slate-950/80 p-1 rounded border border-slate-800/80 gap-1">
            <button
              type="button"
              onClick={() => setViewMode('interactive')}
              className={`px-3 py-1.5 text-xs font-mono uppercase rounded transition-all cursor-pointer text-center flex items-center gap-1.5 font-bold ${
                viewMode === 'interactive'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>3D Orbit</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('multiview')}
              className={`px-3 py-1.5 text-xs font-mono uppercase rounded transition-all cursor-pointer text-center flex items-center gap-1.5 font-bold ${
                viewMode === 'multiview'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Multi-View Guide</span>
            </button>
          </div>
        </div>

        {/* Action Controls Overlay Bar */}
        {viewMode === 'interactive' && (
          <div className="bg-slate-950/50 border-b border-slate-800/60 px-5 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 font-mono">Camera presets:</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCameraPreset('iso')}
                className="px-2 py-1 text-[10px] font-mono uppercase text-slate-300 hover:text-white hover:bg-slate-850 bg-slate-900 border border-slate-800 rounded transition cursor-pointer font-semibold"
              >
                ISO 3D
              </button>
              <button
                type="button"
                onClick={() => setCameraPreset('top')}
                className="px-2 py-1 text-[10px] font-mono uppercase text-slate-300 hover:text-white hover:bg-slate-850 bg-slate-900 border border-slate-800 rounded transition cursor-pointer font-semibold"
              >
                Top (Plan)
              </button>
              <button
                type="button"
                onClick={() => setCameraPreset('front')}
                className="px-2 py-1 text-[10px] font-mono uppercase text-slate-300 hover:text-white hover:bg-slate-850 bg-slate-900 border border-slate-800 rounded transition cursor-pointer font-semibold"
              >
                Front (Elev)
              </button>
              <button
                type="button"
                onClick={() => setCameraPreset('side')}
                className="px-2 py-1 text-[10px] font-mono uppercase text-slate-300 hover:text-white hover:bg-slate-850 bg-slate-900 border border-slate-800 rounded transition cursor-pointer font-semibold"
              >
                Side (Prof)
              </button>
              <div className="w-px h-4 bg-slate-800 mx-1"></div>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.0, z + 0.15))}
                className="p-1 text-slate-300 hover:text-white hover:bg-slate-850 bg-slate-900 border border-slate-800 rounded transition cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))}
                className="p-1 text-slate-300 hover:text-white hover:bg-slate-850 bg-slate-900 border border-slate-800 rounded transition cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}



        {/* Main rendering arena */}
        <div ref={containerRef} className="relative h-[480px] sm:h-[550px] md:h-[600px] bg-[#0F172A] p-1">
          
          <div className={viewMode === 'interactive' ? "w-full h-full" : "grid grid-cols-2 gap-1 w-full h-full"}>
            {/* Box 1: Interactive Orbit 3D (Always mounted, resized depending on grid/full-height) */}
            <div className={`relative border border-slate-800 rounded-lg overflow-hidden bg-slate-950 flex flex-col h-full w-full`}>
              {viewMode === 'multiview' && (
                <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-cyan-950/90 text-cyan-400 border border-cyan-800/50 rounded font-mono text-[9px] uppercase font-bold z-10">
                  Interactive 3D Orbit
                </div>
              )}
              <canvas
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                className="flex-1 w-full h-full block cursor-grab active:cursor-grabbing"
              />
            </div>

            {/* Box 2: Top Plan View (X-Z) - Hidden in interactive mode */}
            <div className={viewMode === 'multiview' ? "relative border border-slate-800 rounded-lg overflow-hidden bg-slate-950 flex flex-col h-full w-full" : "hidden"}>
              <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-slate-900/90 text-slate-400 border border-slate-800 rounded font-mono text-[9px] uppercase font-bold z-10">
                Top View (Plan X-Z)
              </div>
              <canvas ref={topCanvasRef} className="flex-1 w-full h-full block" />
            </div>

            {/* Box 3: Front Elevation (X-Y) - Hidden in interactive mode */}
            <div className={viewMode === 'multiview' ? "relative border border-slate-800 rounded-lg overflow-hidden bg-slate-950 flex flex-col h-full w-full" : "hidden"}>
              <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-slate-900/90 text-slate-400 border border-slate-800 rounded font-mono text-[9px] uppercase font-bold z-10">
                Front View (Elevation X-Y)
              </div>
              <canvas ref={frontCanvasRef} className="flex-1 w-full h-full block" />
            </div>

            {/* Box 4: Side Profile (Z-Y) - Hidden in interactive mode */}
            <div className={viewMode === 'multiview' ? "relative border border-slate-800 rounded-lg overflow-hidden bg-slate-950 flex flex-col h-full w-full" : "hidden"}>
              <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-slate-900/90 text-slate-400 border border-slate-800 rounded font-mono text-[9px] uppercase font-bold z-10">
                Side View (Profile Z-Y)
              </div>
              <canvas ref={sideCanvasRef} className="flex-1 w-full h-full block" />
            </div>
          </div>

          {/* Hover Tooltip (Shared across interaction on the main canvas) */}
          {hoveredBox && viewMode === 'interactive' && (() => {
            const offsetRight = Math.min(dimensions.width * 0.08, 45);
            const hoverProj = {
              screenX: dimensions.width / 2 + offsetRight,
              screenY: dimensions.height / 2 + 50,
            };
            const uldSizeMax = Math.max(uld.baseWidth, uld.baseLength, uld.maxHeight);
            const baseScale = (Math.min(dimensions.width, dimensions.height) / uldSizeMax) * 0.88 * zoom;

            const cx = (hoveredBox.x + hoveredBox.w / 2) - uld.baseWidth / 2;
            const cy = (hoveredBox.y + hoveredBox.h) - uld.maxHeight / 2;
            const cz = (hoveredBox.z + hoveredBox.l / 2) - uld.baseLength / 2;

            const x1 = cx * Math.cos(yaw) - cz * Math.sin(yaw);
            const z1 = cx * Math.sin(yaw) + cz * Math.cos(yaw);
            const y2 = cy * Math.cos(pitch) - z1 * Math.sin(pitch);

            hoverProj.screenX = dimensions.width / 2 + offsetRight + x1 * baseScale;
            hoverProj.screenY = dimensions.height / 2 + 50 - y2 * baseScale;

            const dispL = unit === 'metric' ? Math.round(hoveredBox.w) : Math.round(hoveredBox.w / 2.54);
            const dispH = unit === 'metric' ? Math.round(hoveredBox.h) : Math.round(hoveredBox.h / 2.54);
            const dispW = unit === 'metric' ? Math.round(hoveredBox.l) : Math.round(hoveredBox.l / 2.54);
            const dispWt = unit === 'metric' ? Math.round(hoveredBox.weight) : Math.round(hoveredBox.weight * 2.20462262 * 10) / 10;

            return (
              <div
                className="absolute bg-slate-950/95 border border-slate-800 text-slate-100 p-3 rounded-lg shadow-2xl pointer-events-none select-none max-w-[240px] z-50 flex flex-col gap-1 transition-all duration-75 backdrop-blur-sm"
                style={{
                  left: `${hoverProj.screenX}px`,
                  top: `${hoverProj.screenY - 12}px`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-850 pb-1 mb-1">
                  <span className="text-[10px] font-bold text-cyan-400 font-mono">#{hoveredBox.sequence} LOADED</span>
                  {hoveredBox.reference && (
                    <span className="text-[9px] font-bold text-cyan-300 bg-cyan-950/80 border border-cyan-800/80 px-1.5 py-0.5 rounded font-mono uppercase truncate max-w-[120px]">
                      {hoveredBox.reference}
                    </span>
                  )}
                </div>
                <h4 className="text-xs font-bold text-slate-100 truncate">{hoveredBox.description}</h4>
                <p className="text-[10px] text-slate-400 font-mono">
                  Dims: {dispL}x{dispW}x{dispH} {unit === 'metric' ? 'cm' : 'in'}
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  Weight: {dispWt} {unit === 'metric' ? 'kg' : 'lbs'}
                </p>
                {hoveredBox.hazardClass && hoveredBox.hazardClass !== 'none' && (
                  <span className="mt-1 text-[8px] font-bold text-amber-400 bg-amber-950/60 border border-amber-800/80 px-1.5 py-0.5 rounded uppercase self-start font-mono">
                    ⚠️ {hoveredBox.hazardClass.replace('-', ' ')}
                  </span>
                )}
              </div>
            );
          })()}

          {/* Floating Pallet Dimensions & Clearance Overlay */}
          {placedBoxes.length > 0 && viewMode === 'interactive' && (
            <div className="absolute top-4 left-4 bg-slate-950/90 backdrop-blur-sm border border-slate-800/80 p-3.5 rounded-lg flex flex-col gap-2.5 shadow-2xl max-w-[230px] z-10 text-slate-100">
              <span className="text-[9px] uppercase tracking-wider text-cyan-400 font-bold font-mono flex items-center gap-1 select-none">
                <Info className="w-3.5 h-3.5 text-cyan-400" />
                Pallet Specifications
              </span>
              
              <div className="flex flex-col gap-1 border-t border-slate-800/80 pt-2 text-[10px] font-mono select-none">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 font-medium">Pallet Envelope:</span>
                  <span className="text-slate-200 font-bold">{toUnit(uld.baseLength)} × {toUnit(uld.baseWidth)} × {toUnit(uld.maxHeight)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 font-medium">Used Space:</span>
                  <span className="text-slate-300 font-semibold">{toUnit(usedL)} × {toUnit(usedW)} × {toUnit(usedH)}</span>
                </div>
                <div className="flex justify-between gap-2 border-t border-slate-800/50 pt-1.5 mt-1">
                  <span className="text-emerald-400 font-bold">Leftover Space:</span>
                  <span className="text-emerald-400 font-extrabold">{toUnit(leftoverL)} × {toUnit(leftoverW)} × {toUnit(leftoverH)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Loading Step Count Display Overlay */}
          <div className="absolute bottom-4 right-4 bg-slate-950 border border-slate-800 text-slate-200 px-3 py-1.5 rounded font-mono text-xs shadow-xl z-10">
            Step: {currentStep} / {placedBoxes.length}
          </div>
        </div>

        {/* Playback Controls (Active only if cargo has been successfully loaded) */}
        {placedBoxes.length > 0 && (
          <div className="bg-[#1E293B]/90 border-t border-slate-700/80 px-5 py-4 flex flex-col gap-2.5 shrink-0">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="p-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded transition flex items-center justify-center cursor-pointer shadow-md"
                title={isPlaying ? 'Pause Sequence' : 'Play Sequence'}
              >
                {isPlaying ? <Pause className="w-4 h-4 text-white animate-pulse" /> : <Play className="w-4 h-4 text-white fill-white" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentStep(0);
                }}
                className="p-2 bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded transition cursor-pointer shadow-md"
                title="Reset Animation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <div className="flex-1 flex items-center gap-2">
                <span className="text-[10px] text-slate-500 font-mono">0</span>
                <input
                  type="range"
                  min="0"
                  max={placedBoxes.length}
                  value={currentStep}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentStep(parseInt(e.target.value));
                  }}
                  className="flex-1 accent-cyan-500 h-1 bg-slate-850 rounded-lg appearance-none cursor-pointer"
                />
                <span className="text-[10px] text-slate-500 font-mono">{placedBoxes.length}</span>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 text-center font-mono">
              Drag the timeline to preview each loading step, or toggle play for automatic sequence assembly.
            </div>
          </div>
        )}
      </div>
    );
  }
);

CargoVisualizer.displayName = 'CargoVisualizer';

export default CargoVisualizer;

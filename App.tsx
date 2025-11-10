
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Entity, EntityType, LightType, RollResult, ChatMessage, InitiativeEntry, ViewState, Ruler } from './types';
import { diceParser } from './services/diceParser';
import { UserIcon, MonsterIcon, TrashIcon, SunIcon, MoonIcon } from './components/Icons';

// --- HELPER FUNCTIONS ---
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substring(2);
const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};
const snapToGrid = (coord: number, gridSize: number) => {
    if (gridSize <= 0) return coord;
    return Math.round(coord / gridSize) * gridSize;
};

// --- CHILD COMPONENTS (Defined outside App to prevent re-renders) ---

interface PanelProps {
  children: React.ReactNode;
  title: string;
}
const Panel: React.FC<PanelProps> = ({ children, title }) => (
    <div className="bg-gray-800 rounded-lg shadow-lg p-4 space-y-4">
        <h2 className="text-lg font-bold text-white border-b border-gray-700 pb-2">{title}</h2>
        {children}
    </div>
);

interface ControlPanelProps {
    onMapUpload: (dataUrl: string) => void;
    onAddEntity: (type: EntityType) => void;
    gridSize: number;
    onGridSizeChange: (size: number) => void;
    gridOpacity: number;
    onGridOpacityChange: (opacity: number) => void;
    isGridLocked: boolean;
    onToggleGridLock: () => void;
    isFogActive: boolean;
    onToggleFog: () => void;
    fogOpacity: number;
    onFogOpacityChange: (opacity: number) => void;
}
const ControlPanel: React.FC<ControlPanelProps> = ({ onMapUpload, onAddEntity, gridSize, onGridSizeChange, gridOpacity, onGridOpacityChange, isGridLocked, onToggleGridLock, isFogActive, onToggleFog, fogOpacity, onFogOpacityChange }) => {
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const dataUrl = await fileToBase64(e.target.files[0]);
            onMapUpload(dataUrl);
        }
    };

    return (
        <div className="w-72 bg-gray-900 p-4 space-y-4 overflow-y-auto no-scrollbar h-full flex flex-col">
            <h1 className="text-2xl font-bold text-white text-center">VTT Controls</h1>
            <Panel title="Map & Entities">
                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Load Map Image</label>
                    <input type="file" accept="image/*" onChange={handleFileChange} className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"/>
                </div>
                <div className="flex space-x-2">
                    <button onClick={() => onAddEntity('Token')} className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 flex items-center justify-center space-x-2">
                        <UserIcon className="w-5 h-5"/> <span>Add PC</span>
                    </button>
                    <button onClick={() => onAddEntity('Creature')} className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 flex items-center justify-center space-x-2">
                        <MonsterIcon className="w-5 h-5"/> <span>Add NPC</span>
                    </button>
                </div>
            </Panel>
            <Panel title="Grid Settings">
                <div>
                    <label htmlFor="gridSize" className="block text-sm font-medium text-gray-300">Cell Size</label>
                    <input id="gridSize" type="number" value={gridSize} onChange={e => onGridSizeChange(Number(e.target.value))} min="10" step="5" className="w-full bg-gray-700 text-white p-2 rounded-md mt-1"/>
                </div>
                <div>
                    <label htmlFor="gridOpacity" className="block text-sm font-medium text-gray-300">Opacity ({Math.round(gridOpacity * 100)}%)</label>
                    <input id="gridOpacity" type="range" value={gridOpacity * 100} onChange={e => onGridOpacityChange(Number(e.target.value) / 100)} min="0" max="100" step="5" className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer mt-1"/>
                </div>
                <button onClick={onToggleGridLock} className={`w-full font-bold py-2 px-4 rounded-lg transition duration-200 ${isGridLocked ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-600 hover:bg-gray-700'}`}>
                    {isGridLocked ? 'Snap to Grid: ON' : 'Snap to Grid: OFF'}
                </button>
            </Panel>
            <Panel title="Fog of War">
                 <button onClick={onToggleFog} className={`w-full font-bold py-2 px-4 rounded-lg transition duration-200 ${isFogActive ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-gray-600 hover:bg-gray-700'}`}>
                    {isFogActive ? 'Fog: ON' : 'Fog: OFF'}
                </button>
                 <div>
                    <label htmlFor="fogOpacity" className="block text-sm font-medium text-gray-300">Opacity ({Math.round(fogOpacity * 100)}%)</label>
                    <input id="fogOpacity" type="range" value={fogOpacity * 100} onChange={e => onFogOpacityChange(Number(e.target.value) / 100)} min="0" max="100" step="5" className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer mt-1"/>
                </div>
            </Panel>
        </div>
    );
};

interface SelectedEntityPanelProps {
    entity: Entity;
    onUpdate: (id: string, updates: Partial<Entity>) => void;
    onDelete: (id: string) => void;
    onAddToInitiative: (entityId: string) => void;
}

const SelectedEntityPanel: React.FC<SelectedEntityPanelProps> = ({ entity, onUpdate, onDelete, onAddToInitiative }) => {
    const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const imageUrl = await fileToBase64(e.target.files[0]);
            onUpdate(entity.id, { imageUrl });
        }
    };
    
    const handleStatChange = (stat: 'hp' | 'mp', delta: number) => {
        const newValue = entity[stat] + delta;
        const max = stat === 'hp' ? entity.maxHp : entity.maxMp;
        onUpdate(entity.id, {[stat]: Math.max(0, Math.min(max, newValue))});
    };

    return (
        <div className="w-72 bg-gray-900 p-4 space-y-4 overflow-y-auto no-scrollbar h-full flex flex-col">
            <button onClick={() => onDelete(entity.id)} className="absolute top-2 right-2 text-gray-400 hover:text-red-500">
                <TrashIcon />
            </button>
            <h1 className="text-xl font-bold text-white text-center truncate">{entity.name}</h1>
            <Panel title="Properties">
                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Entity Image</label>
                    <input type="file" accept="image/*" onChange={handleImageChange} className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"/>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-300">Name</label>
                    <input type="text" value={entity.name} onChange={e => onUpdate(entity.id, { name: e.target.value })} className="w-full bg-gray-700 text-white p-2 rounded-md mt-1"/>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-300">Color</label>
                    <input type="color" value={entity.color} onChange={e => onUpdate(entity.id, { color: e.target.value })} className="w-full h-10 p-1 bg-gray-700 rounded-md mt-1 cursor-pointer"/>
                </div>
                 <div>
                    <label className="block text-sm font-medium text-gray-300">Size</label>
                    <input type="number" value={entity.size} onChange={e => onUpdate(entity.id, { size: Number(e.target.value) })} className="w-full bg-gray-700 text-white p-2 rounded-md mt-1"/>
                </div>
            </Panel>

            <Panel title="Stats">
                <div>
                    <label className="block text-sm font-medium text-gray-300">HP</label>
                    <div className="flex items-center space-x-2 mt-1">
                        <input type="number" value={entity.hp} onChange={e => onUpdate(entity.id, { hp: Number(e.target.value)})} className="w-1/2 bg-gray-700 text-white p-2 rounded-md"/>
                        <span className="text-gray-400">/</span>
                        <input type="number" value={entity.maxHp} onChange={e => onUpdate(entity.id, { maxHp: Number(e.target.value)})} className="w-1/2 bg-gray-700 text-white p-2 rounded-md"/>
                        <button onClick={() => handleStatChange('hp', -1)} className="bg-red-600 p-2 rounded-md">-</button>
                        <button onClick={() => handleStatChange('hp', 1)} className="bg-green-600 p-2 rounded-md">+</button>
                    </div>
                </div>
                 <div>
                    <label className="block text-sm font-medium text-gray-300">MP</label>
                    <div className="flex items-center space-x-2 mt-1">
                        <input type="number" value={entity.mp} onChange={e => onUpdate(entity.id, { mp: Number(e.target.value)})} className="w-1/2 bg-gray-700 text-white p-2 rounded-md"/>
                        <span className="text-gray-400">/</span>
                        <input type="number" value={entity.maxMp} onChange={e => onUpdate(entity.id, { maxMp: Number(e.target.value)})} className="w-1/2 bg-gray-700 text-white p-2 rounded-md"/>
                        <button onClick={() => handleStatChange('mp', -1)} className="bg-red-600 p-2 rounded-md">-</button>
                        <button onClick={() => handleStatChange('mp', 1)} className="bg-green-600 p-2 rounded-md">+</button>
                    </div>
                </div>
            </Panel>
            
            {entity.type === 'Token' && (
                <Panel title="Lighting">
                     <div>
                        <label className="block text-sm font-medium text-gray-300">Light Type</label>
                        <select value={entity.lightType} onChange={e => onUpdate(entity.id, { lightType: e.target.value as LightType })} className="w-full bg-gray-700 text-white p-2 rounded-md mt-1">
                            <option value="None">None</option>
                            <option value="Dim">Dim</option>
                            <option value="Clear">Clear</option>
                        </select>
                    </div>
                    {entity.lightType !== 'None' && (
                        <>
                         <div>
                            <label className="block text-sm font-medium text-gray-300">Bright Light Radius</label>
                            <input type="number" value={entity.clearLightRadius} onChange={e => onUpdate(entity.id, { clearLightRadius: Number(e.target.value) })} className="w-full bg-gray-700 text-white p-2 rounded-md mt-1"/>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-300">Dim Light Radius</label>
                            <input type="number" value={entity.dimLightRadius} onChange={e => onUpdate(entity.id, { dimLightRadius: Number(e.target.value) })} className="w-full bg-gray-700 text-white p-2 rounded-md mt-1"/>
                        </div>
                        </>
                    )}
                </Panel>
            )}

            <button onClick={() => onAddToInitiative(entity.id)} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 mt-auto">
                Add to Initiative
            </button>
        </div>
    );
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
}
const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSendMessage }) => {
    const [input, setInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (input.trim()) {
            onSendMessage(input);
            setInput('');
        }
    };
    
    const renderMessageContent = (msg: ChatMessage) => {
        if(msg.isRoll && msg.rollResult) {
            const { notation, rolls, modifier, total } = msg.rollResult;
            return (
                <div className="bg-gray-700 p-2 rounded-lg">
                    <p className="font-semibold">{msg.author} rolled {notation}</p>
                    <p className="text-xs text-gray-400">Rolls: [{rolls.join(', ')}] {modifier !== 0 ? (modifier > 0 ? `+ ${modifier}` : `- ${Math.abs(modifier)}`) : ''}</p>
                    <p className="text-lg font-bold text-indigo-400">Total: {total}</p>
                </div>
            );
        }
        return <p><span className="font-semibold">{msg.author}:</span> {msg.content}</p>;
    }

    return (
        <div className="flex flex-col h-1/2 bg-gray-900 p-2">
            <h3 className="text-xl font-bold text-white p-2 border-b border-gray-700">Chat</h3>
            <div className="flex-1 overflow-y-auto space-y-2 p-2 no-scrollbar">
                {messages.map(msg => (
                    <div key={msg.id} className="text-sm">
                       {renderMessageContent(msg)}
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>
            <form onSubmit={handleSubmit} className="p-2 border-t border-gray-700">
                <input type="text" value={input} onChange={e => setInput(e.target.value)} placeholder="Type a message or /roll 1d20" className="w-full bg-gray-700 text-white p-2 rounded-md"/>
            </form>
        </div>
    );
};


interface InitiativeTrackerProps {
    entries: InitiativeEntry[];
    entities: Record<string, Entity>;
    currentTurnIndex: number;
    onNextTurn: () => void;
    onRemoveFromInitiative: (entityId: string) => void;
}
const InitiativeTracker: React.FC<InitiativeTrackerProps> = ({ entries, entities, currentTurnIndex, onNextTurn, onRemoveFromInitiative }) => {
    return (
        <div className="flex flex-col h-1/2 bg-gray-900 p-2">
            <div className="flex justify-between items-center p-2 border-b border-gray-700">
                <h3 className="text-xl font-bold text-white">Initiative</h3>
                <button onClick={onNextTurn} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-1 px-3 rounded-lg">Next</button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 p-2 no-scrollbar">
                {entries.length === 0 && <p className="text-gray-400 text-center text-sm py-4">No entities in initiative.</p>}
                {entries.map((entry, index) => {
                    const entity = entities[entry.entityId];
                    if (!entity) return null;
                    return (
                        <div key={entity.id} className={`flex items-center justify-between p-2 rounded-md ${index === currentTurnIndex ? 'bg-indigo-800' : 'bg-gray-700'}`}>
                            <div className="flex items-center space-x-2">
                                {entity.imageUrl ? <img src={entity.imageUrl} className="w-8 h-8 rounded-full object-cover" alt={entity.name} /> : <div className="w-8 h-8 rounded-full" style={{backgroundColor: entity.color}}></div>}
                                <span className="font-semibold truncate">{entity.name}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className="font-bold text-lg">{entry.initiative}</span>
                              <button onClick={() => onRemoveFromInitiative(entity.id)} className="text-gray-400 hover:text-red-500">
                                  <TrashIcon className="w-4 h-4" />
                              </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};


interface BattleMapProps {
    entities: Record<string, Entity>;
    mapImage: HTMLImageElement | null;
    viewState: ViewState;
    onViewStateChange: (vs: ViewState) => void;
    gridSize: number;
    gridOpacity: number;
    isGridLocked: boolean;
    isFogActive: boolean;
    fogOpacity: number;
    selectedEntityId: string | null;
    onSelectEntity: (id: string | null) => void;
    onMoveEntity: (id: string, x: number, y: number) => void;
    currentTurnEntityId: string | null;
}

const BattleMap: React.FC<BattleMapProps> = (props) => {
    const { entities, mapImage, viewState, onViewStateChange, gridSize, gridOpacity, isGridLocked, isFogActive, fogOpacity, selectedEntityId, onSelectEntity, onMoveEntity, currentTurnEntityId } = props;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const interactionState = useRef({ isDraggingMap: false, isDraggingEntity: false, lastMouse: { x: 0, y: 0 }, dragTargetId: null as string | null, ruler: { active: false, start: { x: 0, y: 0 }, end: { x: 0, y: 0 } } as Ruler });
    const imageCache = useRef<Record<string, HTMLImageElement>>({});

    const getCanvasMousePosition = useCallback((event: MouseEvent | WheelEvent | React.MouseEvent, canvas: HTMLCanvasElement) => {
        const rect = canvas.getBoundingClientRect();
        const mouseX = event.clientX - rect.left;
        const mouseY = event.clientY - rect.top;
        const mapX = (mouseX / viewState.zoom) - (viewState.pan.x / viewState.zoom);
        const mapY = (mouseY / viewState.zoom) - (viewState.pan.y / viewState.zoom);
        return { mouseX, mouseY, mapX, mapY };
    }, [viewState]);

    // --- Drawing Logic ---
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Ensure images are loaded
        // FIX: Explicitly type `entity` as `Entity` to resolve type inference issues.
        Object.values(entities).forEach((entity: Entity) => {
            if (entity.imageUrl && !imageCache.current[entity.id]) {
                const img = new Image();
                img.src = entity.imageUrl;
                img.onload = () => { /* Request a redraw */ }; // A bit tricky without a dedicated redraw function
                imageCache.current[entity.id] = img;
            }
        });

        const redraw = () => {
            const { pan, zoom } = viewState;
            canvas.width = canvas.parentElement!.clientWidth;
            canvas.height = canvas.parentElement!.clientHeight;

            ctx.fillStyle = '#374151';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.save();
            ctx.translate(pan.x, pan.y);
            ctx.scale(zoom, zoom);
            
            // Draw Map
            if (mapImage) {
                ctx.drawImage(mapImage, 0, 0);
            }

            // Draw Grid
            if (gridSize > 0 && gridOpacity > 0 && mapImage) {
                ctx.strokeStyle = `rgba(255, 255, 255, ${gridOpacity})`;
                ctx.lineWidth = 1 / zoom;
                for (let x = 0; x <= mapImage.width; x += gridSize) {
                    ctx.beginPath();
                    ctx.moveTo(x, 0);
                    ctx.lineTo(x, mapImage.height);
                    ctx.stroke();
                }
                for (let y = 0; y <= mapImage.height; y += gridSize) {
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    ctx.lineTo(mapImage.width, y);
                    ctx.stroke();
                }
            }

            // Draw Entities
            // FIX: Explicitly type `entity` as `Entity` to resolve type inference issues.
            Object.values(entities).forEach((entity: Entity) => {
                // FIX: Explicitly type `p` as `Entity` to resolve type inference issues.
                const isVisible = isFogActive ? Object.values(entities).some((p: Entity) => p.type === 'Token' && p.lightType !== 'None' && Math.hypot(entity.x - p.x, entity.y - p.y) < p.dimLightRadius + entity.size / 2) || entity.type === 'Token' : true;
                if (!isVisible) return;
                
                const img = imageCache.current[entity.id];
                ctx.save();
                ctx.translate(entity.x, entity.y);

                if (entity.id === selectedEntityId || entity.id === currentTurnEntityId) {
                    ctx.beginPath();
                    ctx.arc(0, 0, entity.size / 2 + 5/zoom, 0, Math.PI * 2);
                    ctx.fillStyle = entity.id === currentTurnEntityId ? 'rgba(79, 70, 229, 0.5)' : 'rgba(255, 255, 0, 0.5)';
                    ctx.fill();
                }
                
                if (img && img.complete) {
                    ctx.beginPath();
                    ctx.arc(0, 0, entity.size / 2, 0, Math.PI * 2);
                    ctx.clip();
                    ctx.drawImage(img, -entity.size / 2, -entity.size / 2, entity.size, entity.size);
                } else {
                    ctx.beginPath();
                    ctx.arc(0, 0, entity.size / 2, 0, Math.PI * 2);
                    ctx.fillStyle = entity.color;
                    ctx.fill();
                }
                ctx.restore();
            });

            // Draw Fog of War
            if (isFogActive && mapImage) {
                ctx.save();
                ctx.fillStyle = `rgba(0, 0, 0, ${fogOpacity})`;
                ctx.beginPath();
                ctx.rect(0, 0, mapImage.width, mapImage.height);
                // FIX: Explicitly type `e` and `token` as `Entity` to resolve type inference issues.
                Object.values(entities).filter((e: Entity) => e.type === 'Token' && e.lightType !== 'None').forEach((token: Entity) => {
                    ctx.arc(token.x, token.y, token.dimLightRadius + token.size / 2, 0, Math.PI * 2, true);
                });
                ctx.fill('evenodd');

                ctx.fillStyle = `rgba(0, 0, 0, 0.5)`;
                // FIX: Explicitly type `e` and `token` as `Entity` to resolve type inference issues.
                Object.values(entities).filter((e: Entity) => e.type === 'Token' && e.lightType !== 'None').forEach((token: Entity) => {
                    ctx.beginPath();
                    ctx.arc(token.x, token.y, token.dimLightRadius + token.size / 2, 0, Math.PI * 2);
                    if(token.lightType === 'Clear') {
                        ctx.arc(token.x, token.y, token.clearLightRadius + token.size / 2, 0, Math.PI * 2, true);
                    }
                    ctx.fill('evenodd');
                });
                ctx.restore();
            }

            // Draw Ruler
            const ruler = interactionState.current.ruler;
            if(ruler.active){
                ctx.beginPath();
                ctx.moveTo(ruler.start.x, ruler.start.y);
                ctx.lineTo(ruler.end.x, ruler.end.y);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 4 / zoom;
                ctx.setLineDash([10 / zoom, 10 / zoom]);
                ctx.stroke();
                ctx.setLineDash([]);

                const dist = Math.hypot(ruler.end.x - ruler.start.x, ruler.end.y - ruler.start.y);
                const distInFt = (dist / gridSize) * 5;
                const midX = (ruler.start.x + ruler.end.x) / 2;
                const midY = (ruler.start.y + ruler.end.y) / 2;
                ctx.font = `${16 / zoom}px Inter`;
                ctx.fillStyle = 'white';
                ctx.textAlign = 'center';
                ctx.shadowColor = 'black';
                ctx.shadowBlur = 5 / zoom;
                ctx.fillText(`${distInFt.toFixed(1)} ft`, midX, midY - 10/zoom);
                ctx.shadowBlur = 0;
            }

            ctx.restore();
        };

        redraw();

    }, [entities, mapImage, viewState, gridSize, gridOpacity, isFogActive, fogOpacity, selectedEntityId, currentTurnEntityId]);

    // --- Interaction Logic ---
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        
        const findEntityAt = (mapX: number, mapY: number) => {
            return Object.values(entities)
                .slice() // Create a shallow copy to reverse
                .reverse() // Check from top-most entity
                // FIX: Explicitly type `e` as `Entity` to resolve type inference issues.
                .find((e: Entity) => Math.hypot(mapX - e.x, mapY - e.y) < e.size / 2);
        };
        
        const handleMouseDown = (e: MouseEvent) => {
            const { mouseX, mouseY, mapX, mapY } = getCanvasMousePosition(e, canvas);
            interactionState.current.lastMouse = { x: mouseX, y: mouseY };

            if(e.shiftKey){
                interactionState.current.ruler = { active: true, start: { x: mapX, y: mapY }, end: { x: mapX, y: mapY } };
                return;
            }

            const clickedEntity = findEntityAt(mapX, mapY);
            if (clickedEntity) {
                onSelectEntity(clickedEntity.id);
                interactionState.current.isDraggingEntity = true;
                interactionState.current.dragTargetId = clickedEntity.id;
            } else {
                onSelectEntity(null);
                interactionState.current.isDraggingMap = true;
            }
        };

        const handleMouseMove = (e: MouseEvent) => {
            const { mouseX, mouseY, mapX, mapY } = getCanvasMousePosition(e, canvas);
            const dx = mouseX - interactionState.current.lastMouse.x;
            const dy = mouseY - interactionState.current.lastMouse.y;
            interactionState.current.lastMouse = { x: mouseX, y: mouseY };

            if (interactionState.current.ruler.active) {
                interactionState.current.ruler.end = { x: mapX, y: mapY };
                // A state update would be better to trigger redraw
                onViewStateChange({...viewState});
            } else if (interactionState.current.isDraggingMap) {
                onViewStateChange({ ...viewState, pan: { x: viewState.pan.x + dx, y: viewState.pan.y + dy } });
            } else if (interactionState.current.isDraggingEntity && interactionState.current.dragTargetId) {
                // FIX: Add type assertion to resolve `entity` being inferred as `unknown`.
                const entity = entities[interactionState.current.dragTargetId] as Entity;
                if (entity) {
                    onMoveEntity(entity.id, entity.x + dx / viewState.zoom, entity.y + dy / viewState.zoom);
                }
            }
        };

        const handleMouseUp = (e: MouseEvent) => {
            if (interactionState.current.isDraggingEntity && interactionState.current.dragTargetId) {
                // FIX: Add type assertion to resolve `entity` being inferred as `unknown`.
                const entity = entities[interactionState.current.dragTargetId] as Entity;
                if (entity && isGridLocked) {
                    onMoveEntity(entity.id, snapToGrid(entity.x, gridSize), snapToGrid(entity.y, gridSize));
                }
            }
            interactionState.current = { ...interactionState.current, isDraggingMap: false, isDraggingEntity: false, dragTargetId: null, ruler: { ...interactionState.current.ruler, active: false } };
            // A state update would be better to trigger redraw
            onViewStateChange({...viewState});
        };

        const handleWheel = (e: WheelEvent) => {
            e.preventDefault();
            const { mouseX, mouseY } = getCanvasMousePosition(e, canvas);
            const scaleFactor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
            const newZoom = Math.max(0.2, Math.min(5, viewState.zoom * scaleFactor));
            const zoomDelta = newZoom / viewState.zoom;

            const newPanX = mouseX - (mouseX - viewState.pan.x) * zoomDelta;
            const newPanY = mouseY - (mouseY - viewState.pan.y) * zoomDelta;

            onViewStateChange({ zoom: newZoom, pan: { x: newPanX, y: newPanY } });
        };

        canvas.addEventListener('mousedown', handleMouseDown);
        canvas.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        canvas.addEventListener('wheel', handleWheel);
        return () => {
            canvas.removeEventListener('mousedown', handleMouseDown);
            canvas.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            canvas.removeEventListener('wheel', handleWheel);
        };
    }, [getCanvasMousePosition, onViewStateChange, viewState, entities, onSelectEntity, onMoveEntity, isGridLocked, gridSize]);

    return <canvas ref={canvasRef} className="w-full h-full bg-gray-700 cursor-grab active:cursor-grabbing" />;
};


// --- MAIN APP COMPONENT ---
export default function App() {
    const [entities, setEntities] = useState<Record<string, Entity>>({});
    const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);
    const [viewState, setViewState] = useState<ViewState>({ pan: { x: 0, y: 0 }, zoom: 1 });
    const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
    
    // Config states
    const [gridSize, setGridSize] = useState(70);
    const [gridOpacity, setGridOpacity] = useState(0.3);
    const [isGridLocked, setIsGridLocked] = useState(false);
    const [isFogActive, setIsFogActive] = useState(true);
    const [fogOpacity, setFogOpacity] = useState(0.9);

    // New feature states
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [initiativeList, setInitiativeList] = useState<InitiativeEntry[]>([]);
    const [currentTurnIndex, setCurrentTurnIndex] = useState(-1);

    const selectedEntity = selectedEntityId ? entities[selectedEntityId] : null;
    const currentTurnEntityId = currentTurnIndex >= 0 && initiativeList[currentTurnIndex] ? initiativeList[currentTurnIndex].entityId : null;
    
    // --- LOCAL STORAGE ---
    useEffect(() => {
        const savedState = localStorage.getItem('vttState');
        if (savedState) {
            const state = JSON.parse(savedState);
            setEntities(state.entities || {});
            setViewState(state.viewState || { pan: { x: 0, y: 0 }, zoom: 1 });
            if (state.mapImageUrl) {
                const img = new Image();
                img.src = state.mapImageUrl;
                img.onload = () => setMapImage(img);
            }
            setGridSize(state.gridSize || 70);
            setGridOpacity(state.gridOpacity || 0.3);
            setIsGridLocked(state.isGridLocked || false);
            setIsFogActive(state.isFogActive === undefined ? true : state.isFogActive);
            setFogOpacity(state.fogOpacity || 0.9);
            setChatMessages(state.chatMessages || []);
            setInitiativeList(state.initiativeList || []);
            setCurrentTurnIndex(state.currentTurnIndex || -1);
        }
    }, []);

    useEffect(() => {
        const stateToSave = {
            entities,
            viewState,
            mapImageUrl: mapImage?.src,
            gridSize,
            gridOpacity,
            isGridLocked,
            isFogActive,
            fogOpacity,
            chatMessages,
            initiativeList,
            currentTurnIndex,
        };
        localStorage.setItem('vttState', JSON.stringify(stateToSave));
    }, [entities, viewState, mapImage, gridSize, gridOpacity, isGridLocked, isFogActive, fogOpacity, chatMessages, initiativeList, currentTurnIndex]);

    // --- HANDLERS ---
    const handleMapUpload = useCallback((dataUrl: string) => {
        const img = new Image();
        img.src = dataUrl;
        img.onload = () => {
            setMapImage(img);
            setViewState({ pan: {x:0, y:0}, zoom: 1}); // Reset view
        };
    }, []);

    const handleAddEntity = useCallback((type: EntityType) => {
        const newId = generateId();
        const newEntity: Entity = {
            id: newId,
            type,
            name: type === 'Token' ? 'New Player' : 'New Creature',
            x: (mapImage ? mapImage.width / 2 : 300),
            y: (mapImage ? mapImage.height / 2 : 300),
            size: type === 'Token' ? 70 : 70,
            color: type === 'Token' ? '#3b82f6' : '#ef4444',
            hp: 20, maxHp: 20, mp: 10, maxMp: 10,
            lightType: type === 'Token' ? 'None' : 'None',
            clearLightRadius: 300,
            dimLightRadius: 600,
        };
        setEntities(prev => ({ ...prev, [newId]: newEntity }));
        setSelectedEntityId(newId);
    }, [mapImage]);
    
    const handleUpdateEntity = useCallback((id: string, updates: Partial<Entity>) => {
        setEntities(prev => ({ ...prev, [id]: { ...prev[id], ...updates } }));
    }, []);

    const handleDeleteEntity = useCallback((id: string) => {
        setEntities(prev => {
            const newEntities = { ...prev };
            delete newEntities[id];
            return newEntities;
        });
        setInitiativeList(prev => prev.filter(e => e.entityId !== id));
        setSelectedEntityId(null);
    }, []);

    const handleMoveEntity = useCallback((id: string, x: number, y: number) => {
       setEntities(prev => ({...prev, [id]: {...prev[id], x, y}}));
    }, []);
    
    const handleSendMessage = useCallback((content: string) => {
        let newMessage: ChatMessage;
        if(content.startsWith('/roll ')){
            const rollNotation = content.substring(6);
            const result = diceParser(rollNotation);
            if(result){
                newMessage = { id: generateId(), author: 'GM', content: `rolled ${rollNotation}`, isRoll: true, rollResult: result, timestamp: Date.now() };
            } else {
                newMessage = { id: generateId(), author: 'System', content: `Invalid roll format: ${rollNotation}`, timestamp: Date.now() };
            }
        } else {
            newMessage = { id: generateId(), author: 'GM', content, timestamp: Date.now() };
        }
        setChatMessages(prev => [...prev, newMessage]);
    }, []);
    
    const handleAddToInitiative = useCallback((entityId: string) => {
        if (initiativeList.some(e => e.entityId === entityId)) return;
        const initiative = parseInt(prompt(`Enter initiative for ${entities[entityId].name}:`) || '10');
        if(!isNaN(initiative)) {
            const newList = [...initiativeList, { entityId, initiative }].sort((a, b) => b.initiative - a.initiative);
            setInitiativeList(newList);
            if(currentTurnIndex === -1) setCurrentTurnIndex(0);
        }
    }, [initiativeList, entities, currentTurnIndex]);

    const handleRemoveFromInitiative = useCallback((entityId: string) => {
        setInitiativeList(prev => prev.filter(e => e.entityId !== entityId));
    }, []);

    const handleNextTurn = useCallback(() => {
        if(initiativeList.length > 0) {
            setCurrentTurnIndex(prev => (prev + 1) % initiativeList.length);
        }
    }, [initiativeList]);

    return (
        <div className="flex h-screen bg-gray-900 text-white">
            {selectedEntity ? (
                 <SelectedEntityPanel 
                    entity={selectedEntity} 
                    onUpdate={handleUpdateEntity}
                    onDelete={handleDeleteEntity}
                    onAddToInitiative={handleAddToInitiative}
                 />
            ) : (
                <ControlPanel 
                    onMapUpload={handleMapUpload} 
                    onAddEntity={handleAddEntity}
                    gridSize={gridSize}
                    onGridSizeChange={setGridSize}
                    gridOpacity={gridOpacity}
                    onGridOpacityChange={setGridOpacity}
                    isGridLocked={isGridLocked}
                    onToggleGridLock={() => setIsGridLocked(p => !p)}
                    isFogActive={isFogActive}
                    onToggleFog={() => setIsFogActive(p => !p)}
                    fogOpacity={fogOpacity}
                    onFogOpacityChange={setFogOpacity}
                />
            )}
            
            <main className="flex-1 bg-gray-800 relative">
                <BattleMap 
                    entities={entities}
                    mapImage={mapImage}
                    viewState={viewState}
                    onViewStateChange={setViewState}
                    gridSize={gridSize}
                    gridOpacity={gridOpacity}
                    isGridLocked={isGridLocked}
                    isFogActive={isFogActive}
                    fogOpacity={fogOpacity}
                    selectedEntityId={selectedEntityId}
                    onSelectEntity={setSelectedEntityId}
                    onMoveEntity={handleMoveEntity}
                    currentTurnEntityId={currentTurnEntityId}
                />
            </main>

            <aside className="w-80 bg-gray-900 flex flex-col">
                <ChatPanel messages={chatMessages} onSendMessage={handleSendMessage} />
                <InitiativeTracker 
                    entries={initiativeList} 
                    entities={entities} 
                    currentTurnIndex={currentTurnIndex}
                    onNextTurn={handleNextTurn}
                    onRemoveFromInitiative={handleRemoveFromInitiative}
                />
            </aside>
        </div>
    );
}

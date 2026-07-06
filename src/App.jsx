import React, { useState, useEffect } from 'react';
import { Trash2, Coins, Star, RefreshCw, Flame, AlertCircle, ArrowLeft } from 'lucide-react';
import { DndContext, useDraggable, useDroppable, closestCenter, DragOverlay, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import './index.css';

// --- DATA DEFINITIONS ---
const CUISINES = {
  burger: {
    id: 'burger', name: 'Lanchonete Americana',
    ingredients: ['meat', 'bread', 'lettuce', 'tomato', 'onion', 'egg', 'salt', 'pepper'],
  },
  italian: {
    id: 'italian', name: 'Cantina Italiana',
    ingredients: ['pasta', 'tomato', 'basil', 'meat', 'cheese', 'salt', 'pepper'],
  },
  sushi: {
    id: 'sushi', name: 'Sushi Bar',
    ingredients: ['rice', 'seaweed', 'salmon', 'cucumber', 'salt', 'pepper'],
  }
};

const INGREDIENTS = {
  meat: { id: 'meat', name: 'Carne', icon: '🥩', type: 'core', cookable: true },
  bread: { id: 'bread', name: 'Pão', icon: '🍔', type: 'core' },
  lettuce: { id: 'lettuce', name: 'Alface', icon: '🥬', type: 'core' },
  tomato: { id: 'tomato', name: 'Tomate', icon: '🍅', type: 'core' },
  onion: { id: 'onion', name: 'Cebola', icon: '🧅', type: 'core' },
  egg: { id: 'egg', name: 'Ovo', icon: '🥚', type: 'core', cookable: true },
  salt: { id: 'salt', name: 'Sal', icon: '🧂', type: 'spice' },
  pepper: { id: 'pepper', name: 'Pimenta', icon: '🌶️', type: 'spice' },
  
  pasta: { id: 'pasta', name: 'Massa', icon: '🍝', type: 'core', cookable: true },
  basil: { id: 'basil', name: 'Manjericão', icon: '🌿', type: 'core' },
  cheese: { id: 'cheese', name: 'Queijo', icon: '🧀', type: 'core' },
  
  rice: { id: 'rice', name: 'Arroz', icon: '🍚', type: 'core', cookable: true },
  seaweed: { id: 'seaweed', name: 'Alga', icon: '⬛', type: 'core' },
  salmon: { id: 'salmon', name: 'Salmão', icon: '🍣', type: 'core' },
  cucumber: { id: 'cucumber', name: 'Pepino', icon: '🥒', type: 'core' },
};

const RECIPES = {
  burger: [
    { id: 'tartare', name: 'Steak Tartare', icon: '🥩🥚', base: ['meat_raw', 'egg_raw'], points: 5 },
    { id: 'x_carne', name: 'X-Carne', icon: '🍔🥩', base: ['meat_cooked', 'bread_raw'], points: 5 },
    { id: 'x_egg', name: 'X-Egg', icon: '🍔🥚', base: ['meat_cooked', 'bread_raw', 'egg_cooked'], points: 6 },
    { id: 'burger', name: 'Hambúrguer', icon: '🍔', base: ['meat_cooked', 'bread_raw'], bonusReq: ['lettuce_raw', 'tomato_raw', 'onion_raw'], points: 5 },
    { id: 'salad', name: 'Salada', icon: '🥗', base: ['lettuce_raw', 'tomato_raw'], bonusReq: ['onion_raw'], points: 4 }
  ],
  italian: [
    { id: 'macarrao', name: 'Macarronada', icon: '🍝', base: ['pasta_cooked', 'tomato_raw'], points: 4 },
    { id: 'bolonhesa', name: 'Bolonhesa', icon: '🍝🥩', base: ['pasta_cooked', 'tomato_raw'], bonusReq: ['meat_cooked', 'meat_raw', 'cheese_raw', 'basil_raw'], points: 6 }
  ],
  sushi: [
    { id: 'sashimi', name: 'Sashimi', icon: '🐟', base: ['salmon_raw'], points: 3 },
    { id: 'sushi', name: 'Sushi', icon: '🍣', base: ['rice_cooked', 'salmon_raw'], points: 5 },
    { id: 'temaki', name: 'Temaki', icon: '🍙', base: ['seaweed_raw', 'rice_cooked'], bonusReq: ['salmon_raw', 'cucumber_raw'], points: 5 }
  ]
};

function generateId() {
  return Math.random().toString(36).substr(2, 9);
}

// --- UTILS ---
function getRawStateStr(card, currentTurn) {
    if (card.frozenState) return card.frozenState;
    if (card.cookStartTurn !== undefined) {
         const age = currentTurn - card.cookStartTurn;
         if (age < 3) return card.id + '_cooking';
         if (age < 5) return card.id + '_cooked';
         return card.id + '_burnt';
    }
    return card.id + '_raw';
}

function getDisplayLabel(card, currentTurn) {
    const s = getRawStateStr(card, currentTurn);
    if (s.includes('_cooking')) return 'Cozinhando';
    if (s.includes('_cooked')) return 'No Ponto';
    if (s.includes('_burnt')) return 'Queimada';
    if (card.cookable) return 'Crua';
    return '';
}

function getStateClass(card, currentTurn) {
    const s = getRawStateStr(card, currentTurn);
    if (s.includes('_cooking')) return 'state-cooking';
    if (s.includes('_cooked')) return 'state-cooked';
    if (s.includes('_burnt')) return 'state-burnt';
    if (card.cookable) return 'state-raw';
    return '';
}

// Name generator for fused dishes
function generateFusedName(card, currentTurn) {
   if (!card.fused || card.fused.length === 0) return card.name;
   
   const allItems = [getRawStateStr(card, currentTurn), ...card.fused];
   // See if it matches exactly a recipe base + allowed bonuses
   const cuisineRecipes = RECIPES[card.cuisine || 'burger'] || [];
   
   for (let r of cuisineRecipes) {
      const baseMet = r.base.every(req => allItems.includes(req));
      const hasInvalid = allItems.some(i => !r.base.includes(i) && !(r.bonusReq && r.bonusReq.includes(i)));
      if (baseMet && !hasInvalid) {
         return r.name;
      }
   }
   
   // Generic name: Base com X, Y
   const baseName = card.name;
   const extras = card.fused.map(f => INGREDIENTS[f.split('_')[0]]?.name || f);
   return { name: `${baseName} com ${extras.join(' e ')}`, icon: getGenericIcon(card, currentTurn) };
}

function getGenericIcon(card, currentTurn) {
   if (!card.fused || card.fused.length === 0) return card.icon;
   const allItems = [getRawStateStr(card, currentTurn), ...card.fused];
   return allItems.map(i => INGREDIENTS[i.split('_')[0]]?.icon || '').join('');
}

// --- COMPONENTS ---
function FusedDots({ spices }) {
   if (!spices) return null;
   const saltDots = Array.from({length: spices.salt || 0}).map((_, i) => <div key={`s-${i}`} className="spice-dot salt"></div>);
   const pepperDots = Array.from({length: spices.pepper || 0}).map((_, i) => <div key={`p-${i}`} className="spice-dot pepper"></div>);
   return (
       <div className="spice-dots-container">
           {saltDots}
           {pepperDots}
       </div>
   )
}

function DraggableCard({ card, id, currentTurn }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: id,
    data: { card },
  });
  const style = transform ? {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0 : 1,
    zIndex: 999
  } : undefined;

  const stateLabel = getDisplayLabel(card, currentTurn);
  const stateClass = getStateClass(card, currentTurn);
  const displayInfo = generateFusedName(card, currentTurn);
  const displayName = typeof displayInfo === 'object' ? displayInfo.name : displayInfo;
  const displayIcon = typeof displayInfo === 'object' ? displayInfo.icon : card.icon;

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes} className="card-wrapper">
      <div className={`card ${isDragging ? 'dragging' : ''} ${card.type === 'spice' ? 'card-spice' : ''}`}>
        {stateLabel && <div className={`card-state-badge ${stateClass}`}>{stateLabel}</div>}
        <div className="card-icon">{displayIcon}</div>
        <div className="card-name">{displayName}</div>
        <FusedDots spices={card.spices} />
      </div>
    </div>
  );
}

function StaticCard({ card, currentTurn }) {
  const stateLabel = getDisplayLabel(card, currentTurn);
  const stateClass = getStateClass(card, currentTurn);
  const displayInfo = generateFusedName(card, currentTurn);
  const displayName = typeof displayInfo === 'object' ? displayInfo.name : displayInfo;
  const displayIcon = typeof displayInfo === 'object' ? displayInfo.icon : card.icon;

  return (
    <div className={`card ${card.type === 'spice' ? 'card-spice' : ''}`}>
      {stateLabel && <div className={`card-state-badge ${stateClass}`}>{stateLabel}</div>}
      <div className="card-icon">{displayIcon}</div>
      <div className="card-name">{displayName}</div>
      <FusedDots spices={card.spices} />
    </div>
  );
}

function DroppableSlot({ id, children, className, title }) {
  const { isOver, setNodeRef } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`${className} ${isOver ? 'is-over' : ''}`} title={title}>
      {children}
    </div>
  );
}

// --- MAIN APP ---
export default function App() {
  const [phase, setPhase] = useState('cuisine_selection'); // cuisine_selection, deckbuilding, playing, gameover
  const [cuisine, setCuisine] = useState('burger');
  const [deckConfig, setDeckConfig] = useState({});
  
  const [turn, setTurn] = useState(0);
  const [deck, setDeck] = useState([]);
  const [hand, setHand] = useState([]);
  const [table, setTable] = useState([null, null]); // 2 slots, each holding ONE fused card
  const [stove, setStove] = useState([null]); // 1 slot
  const [discard, setDiscard] = useState([]);
  
  const [customers, setCustomers] = useState([]); // array of {uid, recipe, patience, maxPatience}
  const [nextCustomerIn, setNextCustomerIn] = useState(2);
  const [money, setMoney] = useState(0);
  const [score, setScore] = useState(0);
  
  const [activeDragCard, setActiveDragCard] = useState(null);

  const [showRecipeBook, setShowRecipeBook] = useState(false);

  // Initialize deck config
  useEffect(() => {
    const initialConfig = {};
    CUISINES[cuisine].ingredients.forEach(i => initialConfig[i] = 0);
    setDeckConfig(initialConfig);
  }, [cuisine]);

  const currentTotalCards = Object.values(deckConfig).reduce((a,b) => a+b, 0);
  const hasZero = Object.values(deckConfig).some(v => v === 0);
  const canStart = currentTotalCards >= 15 && currentTotalCards <= 23 && !hasZero; // Limits 15-23

  const updateConfig = (id, delta) => {
    setDeckConfig(prev => {
      const current = prev[id] || 0;
      const newVal = current + delta;
      if (newVal < 0) return prev;
      if (delta > 0 && currentTotalCards >= 23) return prev; // Limit 23
      return { ...prev, [id]: newVal };
    });
  };

  const drawToHand = (currentDeck, currentDiscard, currentHand) => {
      let d = [...currentDeck];
      let disc = [...currentDiscard];
      let h = [...currentHand];
      
      while (h.length < 4) { // ALWAYS 4 CARDS
         if (d.length === 0) {
            if (disc.length === 0) break; // no cards left
            d = [...disc].sort(() => Math.random() - 0.5);
            d = d.map(c => {
               const resetC = {...c};
               delete resetC.cookStartTurn;
               delete resetC.frozenState;
               delete resetC.fused;
               delete resetC.spices;
               return resetC;
            });
            disc = [];
         }
         h.push(d.pop());
      }
      return { newDeck: d, newDiscard: disc, newHand: h };
  };

  const spawnCustomer = (currentCustomers) => {
     if (currentCustomers.length >= 4) return currentCustomers;
     const list = RECIPES[cuisine];
     const recipe = list[Math.floor(Math.random() * list.length)];
     const patience = Math.floor(Math.random() * 6) + 8; // 8 to 13
     const newCust = { uid: generateId(), recipe, patience, maxPatience: patience };
     return [...currentCustomers, newCust];
  };

  const startDay = () => {
    if (!canStart) return;
    let initialDeck = [];
    Object.entries(deckConfig).forEach(([id, count]) => {
      for (let i = 0; i < count; i++) {
        initialDeck.push({ ...INGREDIENTS[id], uid: generateId(), cuisine });
      }
    });
    initialDeck.sort(() => Math.random() - 0.5);
    
    const { newDeck, newDiscard, newHand } = drawToHand(initialDeck, [], []);
    
    setDeck(newDeck);
    setHand(newHand);
    setTable([null, null]);
    setStove([null]);
    setDiscard([]);
    setMoney(0);
    setScore(0);
    setTurn(0);
    
    const initCustomers = spawnCustomer([]);
    setCustomers(initCustomers);
    setNextCustomerIn(Math.floor(Math.random() * 3) + 1); // 1 to 3
    setPhase('playing');
  };

  const advanceTurn = (drawnHand, currentCustomers) => {
    const nextTurn = turn + 1;
    setTurn(nextTurn);
    
    // Decrement patience
    let isGameOver = false;
    let newCustomers = currentCustomers.map(c => {
        const p = c.patience - 1;
        if (p <= 0) isGameOver = true;
        return { ...c, patience: p };
    });

    if (isGameOver) {
        setPhase('gameover');
        return;
    }

    // Spawn logic
    let nextSpawn = nextCustomerIn - 1;
    if (nextSpawn <= 0) {
        newCustomers = spawnCustomer(newCustomers);
        nextSpawn = Math.floor(Math.random() * 3) + 1;
    }
    setNextCustomerIn(nextSpawn);
    setCustomers(newCustomers);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 10, // Requires dragging 10px before the card lifts, preventing accidental clicks
      },
    })
  );

  // --- DND HANDLERS ---
  const handleDragStart = (event) => {
    setActiveDragCard(event.active.data.current.card);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveDragCard(null);
    if (!over) return; 

    const cardUid = active.id;
    const card = active.data.current.card;
    const sourceZone = getCardZone(cardUid);
    const destZone = over.id;

    // If dragged back to hand or source, cancel move without advancing turn
    if (!sourceZone || sourceZone === destZone || destZone === 'hand') return;

    let newHand = [...hand];
    let newTable = [...table];
    let newStove = [...stove];
    let newDiscard = [...discard];
    let newCustomers = [...customers];
    
    let consumedCard = false;
    let cardMoved = false;

    // Helper to find and remove
    const removeCard = () => {
        if (sourceZone === 'hand') newHand = newHand.filter(c => c.uid !== cardUid);
        if (sourceZone === 'table-0') newTable[0] = null;
        if (sourceZone === 'table-1') newTable[1] = null;
        if (sourceZone === 'stove-0') newStove[0] = null;
    };

    // Helper to freeze state if leaving stove
    const maybeFreeze = (c) => {
        if (sourceZone === 'stove-0') {
           const stateStr = getRawStateStr(c, turn);
           if (!c.frozenState) {
               c.frozenState = stateStr;
               delete c.cookStartTurn;
           }
        }
    };

    if (destZone.startsWith('table-')) {
       const slotIdx = destZone === 'table-0' ? 0 : 1;
       const targetCard = newTable[slotIdx];
       
       removeCard();
       maybeFreeze(card);

       if (!targetCard) {
           newTable[slotIdx] = card;
           cardMoved = true;
       } else {
           // FUSION LOGIC (Crafting)
           if (card.type === 'spice') {
               targetCard.spices = targetCard.spices || {};
               targetCard.spices[card.id] = (targetCard.spices[card.id] || 0) + 1;
               consumedCard = true;
           } else {
               const dropStateStr = getRawStateStr(card, turn);
               targetCard.fused = targetCard.fused || [];
               // Block exact duplicates in fused ingredients (simplification to prevent cheese)
               if (targetCard.fused.includes(dropStateStr) || getRawStateStr(targetCard, turn) === dropStateStr) {
                   // Rollback - cancel action if duplicate unless it's a valid recipe (generic block)
                   return; // Illegal move
               }
               targetCard.fused.push(dropStateStr);
               consumedCard = true;
           }
       }
    } 
    else if (destZone === 'trash') {
       removeCard();
       newDiscard.push(card);
       consumedCard = true;
       cardMoved = true;
    } 
    else if (destZone === 'stove-0') {
       if (!card.cookable) return;
       if (newStove[0]) return; // Full
       
       removeCard();
       card.cookStartTurn = turn; // Reset cook timer
       delete card.frozenState;
       newStove[0] = card;
       cardMoved = true;
    }
    else if (destZone.startsWith('customer-')) {
       // SERVING DISH (Drag to Ticket)
       const custId = destZone.replace('customer-', '');
       const custIdx = newCustomers.findIndex(c => c.uid === custId);
       if (custIdx === -1) return;
       const customer = newCustomers[custIdx];

       removeCard();
       maybeFreeze(card);

       // Evaluation
       const allItems = [getRawStateStr(card, turn), ...(card.fused || [])];
       const recipe = customer.recipe;
       
       const baseMet = recipe.base.every(req => allItems.includes(req));
       const hasInvalid = allItems.some(i => !recipe.base.includes(i) && !(recipe.bonusReq && recipe.bonusReq.includes(i)));
       
       if (baseMet && !hasInvalid) {
           let pts = recipe.points;
           let bonus = 0;
           
           // Spice math
           const saltCount = card.spices?.salt || 0;
           if (saltCount > 0 && saltCount <= 2) bonus += saltCount * 5;
           else if (saltCount > 2) bonus -= 10; // penalty
           
           const pepperCount = card.spices?.pepper || 0;
           if (pepperCount > 0 && pepperCount <= 2) bonus += pepperCount * 10;
           else if (pepperCount > 2) bonus -= 20; // penalty

           setScore(s => s + pts);
           setMoney(m => m + bonus + 15);
       } else {
           // Wrong order, no points but customer leaves
       }
       
       newDiscard.push(card);
       newCustomers.splice(custIdx, 1); // Remove served customer
       cardMoved = true;
    }

    if (!cardMoved && !consumedCard) return; // Action invalid/cancelled

    // End of Turn: Ensure Hand is 4
    let currentDeck = [...deck];
    let currentHand = [...newHand];
    let currentDiscard = [...newDiscard];
    
    const res = drawToHand(currentDeck, currentDiscard, currentHand);
    setDeck(res.newDeck);
    setDiscard(res.newDiscard);
    setHand(res.newHand);
    setTable(newTable);
    setStove(newStove);
    
    advanceTurn(res.newHand, newCustomers);
  };

  const getCardZone = (uid) => {
    if (hand.find(c => c.uid === uid)) return 'hand';
    if (table[0]?.uid === uid) return 'table-0';
    if (table[1]?.uid === uid) return 'table-1';
    if (stove[0]?.uid === uid) return 'stove-0';
    return null;
  };

  // --- RENDERING ---
  if (phase === 'gameover') {
     return (
       <div className="app-container deckbuilding-screen">
          <h1 style={{ color: 'var(--accent)', fontSize: '4rem' }}>GAME OVER</h1>
          <h2>Um cliente ficou sem paciência e foi embora furioso!</h2>
          <div className="stats">
            <div>Pontuação Final: {score} pts</div>
            <div>Dinheiro: ${money}</div>
          </div>
          <button className="btn" onClick={() => setPhase('deckbuilding')}>Jogar Novamente</button>
       </div>
     )
  }

  if (phase === 'cuisine_selection') {
    return (
      <div className="app-container deckbuilding-screen">
        <h1 style={{ fontSize: '3rem', textAlign: 'center', marginBottom: '20px' }}>🔥 Cozinha Roguelike V3 🔥</h1>
        <h2>Escolha a sua Especialidade</h2>
        <div style={{ display: 'flex', gap: '20px', marginTop: '30px', flexWrap: 'wrap', justifyContent: 'center' }}>
           {Object.values(CUISINES).map(c => (
             <button key={c.id} className="btn" style={{ padding: '20px', fontSize: '1.2rem', minWidth: '200px' }} onClick={() => {
                 setCuisine(c.id);
                 setPhase('deckbuilding');
             }}>
                {c.name}
             </button>
           ))}
        </div>
      </div>
    );
  }

  if (phase === 'deckbuilding') {
    return (
      <div className="app-container deckbuilding-screen">
        <div style={{ width: '100%', maxWidth: '800px', display: 'flex', justifyContent: 'flex-start', marginBottom: '-20px' }}>
          <button className="btn inactive" style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => setPhase('cuisine_selection')}>
             <ArrowLeft size={20} /> Voltar
          </button>
        </div>
        
        <h1 style={{ fontSize: '2.5rem', textAlign: 'center' }}>{CUISINES[cuisine].name}</h1>

        <div className="glass-panel" style={{ padding: '30px', width: '100%', maxWidth: '800px', marginTop: '20px' }}>
          <h2 style={{ textAlign: 'center', color: !canStart ? 'var(--accent)' : 'var(--text-main)' }}>
            Cardápio ({currentTotalCards}/23)
          </h2>
          <p style={{ textAlign: 'center', marginBottom: '20px', color: 'var(--text-muted)' }}>
            De 15 a 23 cartas no total. Nenhum base zerado.
          </p>
          
          <div className="deck-grid">
            {Object.keys(deckConfig).map(id => {
              const item = INGREDIENTS[id];
              const isZero = deckConfig[id] === 0;
              return (
                <div key={id} className={`deck-item ${isZero ? 'item-zero' : ''}`}>
                  <div className="card" style={{ transform: 'none', cursor: 'default' }}>
                    <div className="card-icon">{item.icon}</div>
                    <div className="card-name">{item.name}</div>
                  </div>
                  <div className="deck-controls">
                    <button onClick={() => updateConfig(id, -1)}>-</button>
                    <span>{deckConfig[id]}</span>
                    <button onClick={() => updateConfig(id, 1)}>+</button>
                  </div>
                </div>
              );
            })}
          </div>
          
          <div style={{ textAlign: 'center', marginTop: '30px' }}>
            <button className="btn" onClick={startDay} disabled={!canStart} style={{ padding: '16px 40px', fontSize: '1.2rem' }}>
              Iniciar o Dia
            </button>
            {!canStart && <p style={{color: 'var(--accent)', marginTop: '10px'}}>Ajuste para ter entre 15 a 23 cartas (e nenhuma zerada).</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="app-container playing-screen">
        <div className="glass-panel top-bar">
          <div className="stats">
            <div className="stat-item"><Star className="order-icon" style={{color: 'var(--warning)', background:'transparent'}} /> {score} pts</div>
            <div className="stat-item"><Coins className="order-icon" style={{color: 'gold', background:'transparent'}} /> ${money}</div>
          </div>
          <div style={{ fontWeight: 600, fontSize: '1.2rem', color: 'var(--text-muted)', display: 'flex', gap: '15px', alignItems: 'center' }}>
             <button className="btn-icon" onClick={() => setShowRecipeBook(true)} title="Ver Receitas">📖 Receitas</button>
             Turno {turn}
          </div>
        </div>

        {showRecipeBook && (
          <div className="modal-overlay" onClick={() => setShowRecipeBook(false)}>
            <div className="modal-content glass-panel" onClick={e => e.stopPropagation()}>
              <h2>Livro de Receitas - {CUISINES[cuisine].name}</h2>
              <div className="recipe-list">
                {RECIPES[cuisine].map(r => (
                   <div key={r.id} className="recipe-row">
                      <div style={{fontSize: '2rem'}}>{r.icon}</div>
                      <div>
                        <div style={{fontWeight: 'bold'}}>{r.name}</div>
                        <div style={{fontSize: '0.9rem', color: 'var(--text-muted)'}}>Base: {r.base.map(b => INGREDIENTS[b.split('_')[0]]?.name).join(' + ')}</div>
                      </div>
                   </div>
                ))}
              </div>
              <button className="btn" onClick={() => setShowRecipeBook(false)} style={{marginTop: '20px', width: '100%'}}>Fechar</button>
            </div>
          </div>
        )}

        <div className="customers-area">
          {customers.map(c => (
            <DroppableSlot key={c.uid} id={`customer-${c.uid}`} className="glass-panel customer">
              <h3 style={{fontSize: '1.3rem', textAlign: 'center'}}>{c.recipe.name}</h3>
              
              <div className="patience-bar">
                 <div className="patience-fill" style={{width: `${(c.patience / c.maxPatience) * 100}%`, background: c.patience < 4 ? 'red' : 'var(--success)'}}></div>
              </div>
              <p style={{fontSize: '0.8rem', color: c.patience < 4 ? 'var(--accent)' : 'var(--text-muted)'}}>
                 Paciência: {c.patience} turnos
              </p>

              <div style={{display:'flex', gap:'5px', marginTop:'10px', fontSize: '2.5rem'}}>
                  {c.recipe.icon}
              </div>
              <p style={{fontSize: '0.75rem', opacity: 0.7, marginTop: '5px'}}>Arrastar prato aqui!</p>
            </DroppableSlot>
          ))}
          {customers.length === 0 && <p style={{opacity: 0.5, margin:'auto'}}>Aguardando clientes...</p>}
        </div>

        <div className="table-row">
           <DroppableSlot id="stove-0" className="glass-panel stove-area" title="Arraste para cozinhar">
               <div className="stove-header"><Flame color="orange" /> Fogão</div>
               <div className="stove-slots">
                  {stove[0] ? <DraggableCard card={stove[0]} id={stove[0].uid} currentTurn={turn} /> : <span className="empty-text">Vazio</span>}
               </div>
            </DroppableSlot>

            <div className="table-area">
              {table.map((slotCard, idx) => (
                <DroppableSlot key={idx} id={`table-${idx}`} className={`table-slot ${slotCard ? 'filled' : ''}`}>
                  {slotCard ? (
                      <DraggableCard card={slotCard} id={slotCard.uid} currentTurn={turn} />
                  ) : (
                    <span className="empty-text">Mesa {idx+1}</span>
                  )}
                </DroppableSlot>
              ))}
            </div>
        </div>

        <div className="bottom-area">
          <div className="deck-pile">
            <RefreshCw size={24} />
            <span>Deck ({deck.length})</span>
          </div>
          
          <DroppableSlot id="hand" className="hand-area">
            {hand.map((card) => (
               <DraggableCard key={card.uid} card={card} id={card.uid} currentTurn={turn} />
            ))}
          </DroppableSlot>

          <div className="discard-pile">
            <span>Descarte ({discard.length})</span>
          </div>
          
          <DroppableSlot id="trash" className="trash-can">
            <Trash2 size={28} />
            <span>Lixo</span>
          </DroppableSlot>
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {activeDragCard ? <StaticCard card={activeDragCard} currentTurn={turn} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

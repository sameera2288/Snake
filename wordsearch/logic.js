export const CATEGORIES = [
  { id: 'animals', name: 'Animals', icon: '🐾', words: 'alligator,alpaca,antelope,badger,beaver,butterfly,cheetah,chicken,dolphin,donkey,elephant,flamingo,fox,giraffe,hamster,hedgehog,jaguar,kangaroo,koala,leopard,lion,lobster,monkey,octopus,otter,owl,panda,panther,parrot,penguin,rabbit,raccoon,seahorse,shark,sheep,squirrel,tiger,toucan,turtle,wolf,zebra' },
  { id: 'food', name: 'Food and Drinks', icon: '🍓', words: 'almond,apple,avocado,bacon,bagel,banana,basil,blueberry,bread,broccoli,butter,cabbage,caramel,carrot,cheddar,cherry,chocolate,cinnamon,coconut,cookie,cucumber,dumpling,espresso,garlic,ginger,grapefruit,hamburger,honey,lasagna,lemon,lettuce,mango,marshmallow,milkshake,muffin,mushroom,noodles,omelet,orange,pancake,peanut,pineapple,pistachio,popcorn,potato,pumpkin,raspberry,sandwich,sausage,spinach,strawberry,tomato,vanilla,watermelon,yogurt' },
  { id: 'nature', name: 'Nature', icon: '🌿', words: 'acorn,autumn,bamboo,blossom,brook,canyon,cave,cliff,cloud,coast,coral,creek,desert,dew,earth,fern,field,flower,forest,glacier,grass,grove,harbor,hill,island,jungle,lagoon,leaf,meadow,meteor,mountain,moss,ocean,orchid,petal,prairie,rainbow,river,root,savanna,shore,sprout,stream,summit,sunset,thunder,valley,waterfall,willow,woodland' },
  { id: 'places', name: 'Countries and Cities', icon: '🗺️', words: 'amsterdam,athens,auckland,bangkok,beijing,berlin,boston,cairo,canada,chicago,delhi,dublin,egypt,finland,florence,france,havana,helsinki,hongkong,iceland,jakarta,kenya,lisbon,london,madrid,mexico,mumbai,nairobi,nepal,oslo,ottawa,paris,peru,prague,quito,rome,seoul,singapore,sydney,tokyo,toronto,vienna,warsaw' },
  { id: 'technology', name: 'Technology', icon: '💡', words: 'adapter,algorithm,android,antenna,app,backup,battery,bluetooth,browser,cable,camera,charger,chip,click,cloud,computer,cursor,cyber,database,digital,display,download,ethernet,file,firewall,folder,keyboard,laptop,laser,login,microphone,modem,monitor,network,online,password,podcast,printer,program,robot,router,satellite,screen,server,software,tablet,upload,website,wifi,wireless' },
  { id: 'sports', name: 'Sports', icon: '⚽', words: 'archery,athlete,badminton,baseball,basketball,bowling,boxing,cycling,diving,fitness,football,goal,golf,gymnastics,hockey,jogging,judo,kayaking,marathon,medal,paddling,pitch,racing,referee,rowing,rugby,running,sailing,skating,skiing,soccer,softball,sprinting,stadium,surfing,swimming,tennis,track,training,volleyball,wrestling' },
  { id: 'entertainment', name: 'Movies and Entertainment', icon: '🎬', words: 'actor,animation,ballad,blockbuster,cartoon,cinema,comedy,concert,costume,director,documentary,drama,episode,festival,fiction,film,finale,hero,improv,jazz,magician,melody,musical,mystery,orchestra,performer,piano,podcast,puppet,romance,screenplay,series,singer,sitcom,soundtrack,stage,stunt,studio,theater,thriller,violin,western' },
  { id: 'space', name: 'Space', icon: '🚀', words: 'asteroid,astronaut,astronomy,atmosphere,comet,constellation,cosmos,crater,earth,eclipse,galaxy,gravity,jupiter,lander,lunar,meteor,moon,nebula,neptune,orbit,planet,pluto,probe,radiation,rocket,saturn,satellite,shuttle,solar,spaceship,star,stardust,station,supernova,telescope,uranus,venus,universe,vacuum,zenith' },
  { id: 'knowledge', name: 'General Knowledge', icon: '🧠', words: 'adventure,alphabet,ancient,answer,art,book,brain,calendar,capital,chapter,chemistry,code,culture,curiosity,discovery,fact,history,language,library,longitude,map,mammal,mathematics,memory,minute,museum,mystery,nickname,octagon,opposite,paragraph,pattern,perimeter,philosophy,planet,poetry,question,quiz,science,season,sentence,symbol,triangle,universe,vocabulary,weather,weekday,word' },
];
export const CATEGORY_OPTIONS = [...CATEGORIES, { id: 'random', name: 'Random Mix', icon: '🎲', words: '' }];

export const DIFFICULTIES = [
  { id: 'beginner', label: 'Beginner', size: 6, count: 5, minLength: 3, maxLength: 5, directions: [[0, 1], [1, 0]] },
  { id: 'easy', label: 'Easy', size: 8, count: 8, minLength: 3, maxLength: 7, directions: [[0, 1], [0, -1], [1, 0], [-1, 0]] },
  { id: 'medium', label: 'Medium', size: 10, count: 12, minLength: 4, maxLength: 9, directions: [[0, 1], [1, 0], [1, 1], [1, -1]] },
  { id: 'hard', label: 'Hard', size: 12, count: 16, minLength: 4, maxLength: 12, directions: [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]] },
  { id: 'expert', label: 'Expert', size: 15, count: 20, minLength: 4, maxLength: 14, directions: [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]] },
];

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function chooseWords(categoryId, difficulty, random = Math.random) {
  const category = CATEGORY_OPTIONS.find((item) => item.id === categoryId);
  if (!category) throw new Error(`Unknown word category: ${categoryId}`);
  const sourceWords = categoryId === 'random'
    ? CATEGORIES.flatMap((item) => item.words.split(','))
    : category.words.split(',');
  const eligible = [...new Set(sourceWords.map((word) => word.toUpperCase()))]
    .filter((word) => word.length >= difficulty.minLength && word.length <= difficulty.maxLength);
  if (eligible.length < difficulty.count) throw new Error(`Not enough words for ${category.name} at ${difficulty.label} difficulty.`);
  return shuffle(eligible, random).slice(0, difficulty.count);
}

function candidatePlacements(word, size, directions, random) {
  const placements = [];
  for (const [dr, dc] of directions) {
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const endRow = row + dr * (word.length - 1);
        const endColumn = column + dc * (word.length - 1);
        if (endRow < 0 || endRow >= size || endColumn < 0 || endColumn >= size) continue;
        const cells = Array.from({ length: word.length }, (_, i) => [row + dr * i, column + dc * i]);
        placements.push({ row, column, dr, dc, cells });
      }
    }
  }
  return shuffle(placements, random);
}

function pathKey(cells) {
  const forward = cells.map(([row, column]) => `${row}:${column}`).join(',');
  const backward = [...cells].reverse().map(([row, column]) => `${row}:${column}`).join(',');
  return forward < backward ? forward : backward;
}

function solvePlacements(words, size, directions, random, nodeLimit) {
  const grid = Array.from({ length: size }, () => Array(size).fill(''));
  const placements = new Map();
  const orderedWords = [...words].sort((a, b) => b.length - a.length);
  const options = new Map(orderedWords.map((word) => [word, candidatePlacements(word, size, directions, random)]));
  let nodes = 0;

  function place(index, occupiedPaths) {
    if (index === orderedWords.length) return true;
    const word = orderedWords[index];
    for (const candidate of options.get(word)) {
      nodes += 1;
      if (nodes > nodeLimit) return false;
      const key = pathKey(candidate.cells);
      if (occupiedPaths.has(key)) continue;
      let fits = true;
      for (let i = 0; i < word.length; i += 1) {
        const [row, column] = candidate.cells[i];
        if (grid[row][column] && grid[row][column] !== word[i]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;

      const changed = [];
      for (let i = 0; i < word.length; i += 1) {
        const [row, column] = candidate.cells[i];
        if (!grid[row][column]) {
          grid[row][column] = word[i];
          changed.push([row, column]);
        }
      }
      placements.set(word, candidate);
      occupiedPaths.add(key);
      if (place(index + 1, occupiedPaths)) return true;
      occupiedPaths.delete(key);
      placements.delete(word);
      changed.forEach(([row, column]) => { grid[row][column] = ''; });
    }
    return false;
  }

  if (!place(0, new Set())) return null;
  return { grid, placements };
}

export function validatePuzzle(puzzle) {
  if (!puzzle || !Array.isArray(puzzle.grid) || puzzle.grid.length !== puzzle.difficulty.size
    || !Array.isArray(puzzle.words) || puzzle.words.length !== puzzle.difficulty.count
    || puzzle.words.some((word, index) => puzzle.words.indexOf(word) !== index)) return false;
  const size = puzzle.difficulty.size;
  if (puzzle.grid.some((row) => row.length !== size || row.some((letter) => !/^[A-Z]$/.test(letter)))) return false;
  return puzzle.words.every((word) => {
    const placement = puzzle.placements.get(word);
    if (!placement || placement.cells.length !== word.length) return false;
    return placement.cells.every(([row, column], index) => puzzle.grid[row]?.[column] === word[index]);
  });
}

export function generatePuzzle(categoryId, difficulty, random = Math.random) {
  const words = chooseWords(categoryId, difficulty, random);
  let solved = null;
  for (let attempt = 0; attempt < 8 && !solved; attempt += 1) {
    solved = solvePlacements(words, difficulty.size, difficulty.directions, random, 600000);
  }
  if (!solved) throw new Error('Could not generate a valid puzzle. Please try a new game.');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const grid = solved.grid.map((row) => row.map((letter) => letter || alphabet[Math.floor(random() * alphabet.length)]));
  const puzzle = { categoryId, difficulty, words, grid, placements: solved.placements };
  if (!validatePuzzle(puzzle)) throw new Error('Generated puzzle validation failed.');
  return puzzle;
}

export function selectionPath(start, end, size) {
  const dr = end.row - start.row;
  const dc = end.column - start.column;
  if (!dr && !dc) return [{ row: start.row, column: start.column }];
  if (Math.abs(dr) !== Math.abs(dc) && dr !== 0 && dc !== 0) return [];
  const stepRow = Math.sign(dr);
  const stepColumn = Math.sign(dc);
  const length = Math.max(Math.abs(dr), Math.abs(dc)) + 1;
  const path = Array.from({ length }, (_, index) => ({
    row: start.row + stepRow * index,
    column: start.column + stepColumn * index,
  }));
  return path.every((cell) => cell.row >= 0 && cell.row < size && cell.column >= 0 && cell.column < size) ? path : [];
}

export function matchSelection(path, grid, words, found = new Set()) {
  if (!path.length) return null;
  const selected = path.map(({ row, column }) => grid[row]?.[column] || '').join('');
  const match = words.find((word) => !found.has(word) && (word === selected || word === [...selected].reverse().join('')));
  return match || null;
}


// Import Modules
import { extincionActor } from "./actor/actor.js";
import { extincionActorSheet } from "./actor/actor-sheet.js";
import { extincionItem } from "./item/item.js";
import { extincionItemSheet } from "./item/item-sheet.js";

async function preloadHandlebarsTemplates() {
  const templatePaths = [
    'systems/extincion/templates/actor/sub-talents.hbs',
    'systems/extincion/templates/actor/sub-items.hbs'
  ];
  return foundry.applications.handlebars.loadTemplates(templatePaths);
};

Hooks.once('init', async function() {

  game.extincion = {
    extincionActor,
    extincionItem
  };

  /**
   * Set an initiative formula for the system
   * @type {String}
   */
  CONFIG.Combat.initiative = {
    formula: "1d20",
    decimals: 2
  };

  // Define custom Document classes
  CONFIG.Actor.documentClass = extincionActor;
  CONFIG.Item.documentClass = extincionItem;

  // Register sheet application classes
  const { collections } = foundry.documents;
  const { sheets } = foundry.appv1;
  collections.Actors.unregisterSheet("core", sheets.ActorSheet);
  collections.Actors.registerSheet("extincion", extincionActorSheet, { makeDefault: true });
  collections.Items.unregisterSheet("core", sheets.ItemSheet);
  collections.Items.registerSheet("extincion", extincionItemSheet, { makeDefault: true });

  // If you need to add Handlebars helpers, here are a few useful examples:
  Handlebars.registerHelper('concat', function() {
    var outStr = '';
    for (var arg in arguments) {
      if (typeof arguments[arg] != 'object') {
        outStr += arguments[arg];
      }
    }
    return outStr;
  });

  Handlebars.registerHelper('toLowerCase', function(str) {
    return str.toLowerCase();
  });

  // The "select" block helper was removed from Foundry core in V13/V14;
  // restore it since our templates rely on it to mark the chosen <option>.
  Handlebars.registerHelper('select', function(selected, options) {
    const escapedValue = Handlebars.escapeExpression(selected);
    const html = options.fn(this);
    return html.replace(new RegExp(` value="${escapedValue}"`), '$& selected');
  });

  preloadHandlebarsTemplates();
});

/**
 * Highlight critical success or failure on d20 rolls
 */
Hooks.on("renderChatMessageHTML", (message, html, data) => {

  // Only rolls created by our own sheets carry this flag; leave every other
  // message's real content (core /roll, initiative, other modules) untouched.
  const rolldata = message.flags.extincion?.rolldata;
  if (rolldata === undefined) return;
  message.content = rolldata;
  message.actor = game.actors.get(message.speaker.actor);

  if (!message.isRoll) return;

  const diceFormula = html.querySelector(".dice-formula");
  const diceTotal = html.querySelector(".dice-total");

  // si es una tirada de daño.
  if (message.content == "damagemin" || message.content == "damageval") {
    diceFormula.classList.add("dice-tooltip");
    diceFormula.textContent = strFormula;
    diceTotal.textContent = `${game.i18n.localize("EXTINCION.DamagePoints")}: ${message.rolls[0].total}`;
    return
  }

  // si es una tirada de adrenalina
  if (message.content == "adrenaline" || message.content.includes("usedice")) {
    if (message.rolls[0].total <= 2) {
      diceTotal.classList.add("failure");
      if (message.content.includes("adrenaline")) str = game.i18n.localize("EXTINCION.AdrenalineFailure");
      if (message.content.includes("usedice")) str = game.i18n.localize("EXTINCION.UseDiceFailure");
    } else if (message.rolls[0].total > 2) {
      diceTotal.classList.add("success");
      if (message.content.includes("adrenaline")) str = game.i18n.localize("EXTINCION.AdrenalineSuccess");
      if (message.content.includes("usedice")) str = game.i18n.localize("EXTINCION.UseDiceSuccess");
    }
    diceFormula.classList.add("dice-tooltip");
    diceFormula.textContent = strFormula;
    diceTotal.textContent = str.toString();
    diceTotal.innerHTML = `<li class="extincion-rolls ${message.rolls[0].formula}">${message.rolls[0].total}</li> ${str.toString()}`; //<--------- TODO?
    return
  }

  // si no tenemos actor, salimos.
  if (message.actor === undefined) return;

  // Si es una tirada de habilidades
  var val = message.actor.system.abilities[message.content].value;
  var val_oper = val - message.rolls[0].total;
  var str = `${diceFormula.textContent} - ${val}(${message.content})`;
  var strFormula = `${message.rolls[0].total} | ${val}(${message.content})`;

  // Si es una tirada de habilidades
  if (message.rolls[0].total == 1) {
    diceTotal.classList.add("success");
    str = game.i18n.localize("EXTINCION.crit");
  } else if (message.rolls[0].total == 20) {
    diceTotal.classList.add("failure");
    str = game.i18n.localize("EXTINCION.flaw");
  } else if (val_oper > 0) {
    diceTotal.classList.add("success");
    str = game.i18n.localize("EXTINCION.success");
  } else if (val_oper <= 0) {
    diceTotal.classList.add("failure");
    str = game.i18n.localize("EXTINCION.failure");
  }
  delete data.message.content;

  diceFormula.classList.add("dice-tooltip");
  diceFormula.textContent = strFormula;
  diceTotal.innerHTML = `<li class="extincion-rolls d${message.rolls[0].dice[0].faces}">${message.rolls[0].total}</li> ${str.toString()}`;
});

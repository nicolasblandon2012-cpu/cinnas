require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials
} = require("discord.js");

const {
  handleDM,
  handleStaffMessage
} = require("./systems/modmail");

const {
  handleHelp,
  handleHelpInteraction
} = require("./systems/help");

const {
  handleChannels
} = require("./systems/channels");

const {
  handleModerationHistory
} = require("./systems/moderation");

const {
  handleUsers
} = require("./systems/users");

const {
  handleBans
} = require("./systems/bans");

const {
  handleKicks
} = require("./systems/kicks");

const {
  handleWarns
} = require("./systems/warns");

const {
  handleTimeouts
} = require("./systems/timeouts");

const {
  handleMass
} = require("./systems/mass");

const {
  handleJails
} = require("./systems/jails");

const {
  handleMessages
} = require("./systems/messages");


const client = new Client({

  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessages
  ],

  partials: [
    Partials.Channel
  ]

});


// ─────────────────────────────────────
// READY
// ─────────────────────────────────────

client.once(
  "ready",
  () => {

    console.log(
      `✓ ${client.user.tag} is online.`
    );

  }
);


// ─────────────────────────────────────
// MESSAGE CREATE
// ─────────────────────────────────────

client.on(
  "messageCreate",
  async message => {

    if (message.author.bot) {
      return;
    }

    try {

      // ─────────────────────────
      // MEMBER DMs
      // ─────────────────────────

      if (
        message.channel.isDMBased()
      ) {

        await handleDM(message);

        return;
      }


      // ─────────────────────────
      // SERVER
      // ─────────────────────────

      if (
        ![
          "1532670238011822210",
          "1465635501758222491"
        ].includes(message.guildId)
      ) {
        return;
      }


      // ─────────────────────────
      // HELP
      // ─────────────────────────

      const helpHandled =
        await handleHelp(message);

      if (helpHandled) {
        return;
      }


      // ─────────────────────────
      // CHANNELS
      // ─────────────────────────

      const channelsHandled =
        await handleChannels(message);

      if (channelsHandled) {
        return;
      }


      // ─────────────────────────
      // MODERATION HISTORY
      // ─────────────────────────

      const moderationHandled =
        await handleModerationHistory(message);

      if (moderationHandled) {
        return;
      }


      // ─────────────────────────
      // USERS
      // ─────────────────────────

      const usersHandled =
        await handleUsers(message);

      if (usersHandled) {
        return;
      }


      // ─────────────────────────
      // BANS
      // ─────────────────────────

      const bansHandled =
        await handleBans(message);

      if (bansHandled) {
        return;
      }


      // ─────────────────────────
      // KICKS
      // ─────────────────────────

      const kicksHandled =
        await handleKicks(message);

      if (kicksHandled) {
        return;
      }


      // ─────────────────────────
      // WARNS
      // ─────────────────────────

      const warnsHandled =
        await handleWarns(message);

      if (warnsHandled) {
        return;
      }


      // ─────────────────────────
      // TIMEOUTS
      // ─────────────────────────

      const timeoutsHandled =
        await handleTimeouts(message);

      if (timeoutsHandled) {
        return;
      }


      // ─────────────────────────
      // MASS MODERATION
      // ─────────────────────────

      const massHandled =
        await handleMass(message);

      if (massHandled) {
        return;
      }


      // ─────────────────────────
      // JAILS
      // ─────────────────────────

      const jailsHandled =
        await handleJails(message);

      if (jailsHandled) {
        return;
      }


      // ─────────────────────────
      // MESSAGES
      // ─────────────────────────

      const messagesHandled =
        await handleMessages(message);

      if (messagesHandled) {
        return;
      }


      // ─────────────────────────
      // MODMAIL
      // ─────────────────────────

      await handleStaffMessage(
        message
      );


    } catch (error) {

      console.error(
        "⚠ Bot error:",
        error
      );

    }

  }
);


// ─────────────────────────────────────
// INTERACTIONS
// ─────────────────────────────────────

client.on(
  "interactionCreate",
  async interaction => {

    if (
      !interaction.isStringSelectMenu() &&
      !interaction.isButton()
    ) {
      return;
    }

    try {

      const handled =
        await handleHelpInteraction(
          interaction
        );

      if (handled) {
        return;
      }

    } catch (error) {

      console.error(
        "⚠ Interaction error:",
        error
      );

      if (
        !interaction.replied &&
        !interaction.deferred
      ) {

        await interaction.reply({
          content:
            "Something went wrong while processing this interaction.",
          ephemeral: true
        });

      }

    }

  }
);


// ─────────────────────────────────────
// TOKEN
// ─────────────────────────────────────

if (
  !process.env.DISCORD_TOKEN
) {

  console.error(
    "⚠ Missing DISCORD_TOKEN in .env"
  );

  process.exit(1);
}


client.login(
  process.env.DISCORD_TOKEN
);
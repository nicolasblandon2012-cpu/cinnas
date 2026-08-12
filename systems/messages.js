const {
  EmbedBuilder,
  PermissionFlagsBits
} = require("discord.js");

const {
  addHistory
} = require("./moderation");

const PREFIX = process.env.PREFIX || ".";

// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function actionEmbed(description) {
  return new EmbedBuilder()
    .setDescription(description);
}

function moderatorCan(message, permission) {
  return message.member.permissions.has(permission);
}

function botCan(message, permission) {
  return message.guild.members.me.permissions.has(permission);
}

function getReason(args) {
  return args.join(" ").trim() || "No reason provided";
}

// ─────────────────────────────────────
// PURGE
// ─────────────────────────────────────

async function purge(message, args) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ManageMessages
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.ManageMessages
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to manage messages."
        )
      ]
    });

    return true;
  }

  const amount = Number(args[0]);

  if (
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > 100
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}purge <1-100>\``
        )
      ]
    });

    return true;
  }

  try {
    const deleted =
      await message.channel.bulkDelete(
        amount,
        true
      );

    addHistory(
      message.guild,
      message.author.id,
      "Purge",
      `Deleted ${deleted.size} messages in #${message.channel.name}`,
      message.author
    );

    const response =
      await message.channel.send({
        embeds: [
          actionEmbed(
            `<a:000:1536075531114643606> successfully deleted **${deleted.size}** messages.`
          )
        ]
      });

    setTimeout(() => {
      response.delete().catch(() => {});
    }, 5000);

  } catch (error) {
    console.error(
      "Purge error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't delete those messages."
        )
      ]
    });
  }

  return true;
}

// ─────────────────────────────────────
// CLEAR
// ─────────────────────────────────────

async function clear(message, args) {
  return purge(
    message,
    args
  );
}

// ─────────────────────────────────────
// SLOWMODE
// ─────────────────────────────────────

async function slowmode(message, args) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ManageChannels
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to change slowmode."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.ManageChannels
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to manage this channel."
        )
      ]
    });

    return true;
  }

  const input =
    args[0]?.toLowerCase();

  if (!input) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}slowmode <seconds>\`\n` +
          `Disable: \`${PREFIX}slowmode off\``
        )
      ]
    });

    return true;
  }

  if (input === "off") {
    try {
      await message.channel.setRateLimitPerUser(
        0,
        `Slowmode disabled by ${message.author.tag}`
      );

      addHistory(
        message.guild,
        message.author.id,
        "Slowmode",
        `Disabled in #${message.channel.name}`,
        message.author
      );

      await message.reply({
        embeds: [
          actionEmbed(
            `<a:000:1536075531114643606> slowmode has been **disabled**.`
          )
        ]
      });

    } catch (error) {
      console.error(
        "Slowmode error:",
        error
      );

      await message.reply({
        embeds: [
          actionEmbed(
            "<a:1h_v_exclamationmark:1536099391503335424> I couldn't change slowmode."
          )
        ]
      });
    }

    return true;
  }

  const seconds =
    Number(input);

  if (
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 21600
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> slowmode must be between **0 and 21600 seconds**."
        )
      ]
    });

    return true;
  }

  try {
    await message.channel.setRateLimitPerUser(
      seconds,
      `Slowmode changed by ${message.author.tag}`
    );

    addHistory(
      message.guild,
      message.author.id,
      "Slowmode",
      `Set to ${seconds}s in #${message.channel.name}`,
      message.author
    );

    await message.reply({
      embeds: [
        actionEmbed(
          `<a:000:1536075531114643606> slowmode set to **${seconds}s**.`
        )
      ]
    });

  } catch (error) {
    console.error(
      "Slowmode error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't change slowmode."
        )
      ]
    });
  }

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleMessages(message) {
  if (message.author.bot) {
    return false;
  }

  if (!message.guild) {
    return false;
  }

  if (!message.content.startsWith(PREFIX)) {
    return false;
  }

  const args =
    message.content
      .slice(PREFIX.length)
      .trim()
      .split(/\s+/);

  const command =
    args.shift()?.toLowerCase();

  switch (command) {
    case "purge":
      return purge(
        message,
        args
      );

    case "clear":
      return clear(
        message,
        args
      );

    case "slowmode":
      return slowmode(
        message,
        args
      );

    default:
      return false;
  }
}

module.exports = {
  handleMessages
};
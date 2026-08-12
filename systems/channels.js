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

// ─────────────────────────────────────
// LOCKDOWN
// ─────────────────────────────────────

async function lockdown(message) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ManageChannels
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use lockdown."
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

  const everyone =
    message.guild.roles.everyone;

  try {
    await message.channel.permissionOverwrites.edit(
      everyone,
      {
        SendMessages: false,
        AddReactions: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false
      },
      {
        reason: `Channel lockdown by ${message.author.tag}`
      }
    );

    addHistory(
      message.guild,
      message.author.id,
      "Lockdown",
      `Locked down #${message.channel.name}`,
      message.author
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:000:1536075531114643606> this channel is now under **lockdown**."
        )
      ]
    });

  } catch (error) {
    console.error(
      "Lockdown error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't activate lockdown."
        )
      ]
    });
  }

  return true;
}

// ─────────────────────────────────────
// UNLOCKDOWN
// ─────────────────────────────────────

async function unlockdown(message) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ManageChannels
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to remove lockdown."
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

  const everyone =
    message.guild.roles.everyone;

  try {
    await message.channel.permissionOverwrites.edit(
      everyone,
      {
        SendMessages: null,
        AddReactions: null,
        CreatePublicThreads: null,
        CreatePrivateThreads: null
      },
      {
        reason: `Lockdown removed by ${message.author.tag}`
      }
    );

    addHistory(
      message.guild,
      message.author.id,
      "Unlockdown",
      `Removed lockdown from #${message.channel.name}`,
      message.author
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:000:1536075531114643606> the channel lockdown has been **removed**."
        )
      ]
    });

  } catch (error) {
    console.error(
      "Unlockdown error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't remove the lockdown."
        )
      ]
    });
  }

  return true;
}

// ─────────────────────────────────────
// CHANNEL INFO
// ─────────────────────────────────────

async function channelInfo(message) {
  const channel = message.channel;

  const type =
    channel.type === 0
      ? "text"
      : channel.type === 2
        ? "voice"
        : channel.type === 5
          ? "announcement"
          : "channel";

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:s4_ribbon:1536105740396400641> **${channel.name}**\n\n` +
        `<:1h_z_0:1536099399652999279> type : **${type}**\n` +
        `<:1h_z_1:1536099402895073443> id : \`${channel.id}\`\n` +
        `<:1h_z_0:1536099399652999279> category : ${channel.parent || "none"}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────
// NOTE: "lock" / "unlock" are intentionally NOT routed here —
// those names are reserved for modmail ticket locking (modmail.js).
// This system only owns "lockdown" / "unlockdown" / "channelinfo".
// ─────────────────────────────────────

async function handleChannels(message) {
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
    case "lockdown":
      return lockdown(message);

    case "unlockdown":
      return unlockdown(message);

    case "channelinfo":
    case "cinfo":
      return channelInfo(message);

    default:
      return false;
  }
}

module.exports = {
  handleChannels
};
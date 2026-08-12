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

function moderatorCan(message) {
  return message.member.permissions.has(
    PermissionFlagsBits.ManageRoles
  );
}

function botCan(message) {
  return message.guild.members.me.permissions.has(
    PermissionFlagsBits.ManageRoles
  );
}

function findMember(message, input) {
  if (!input) {
    return null;
  }

  const mention =
    input.match(/^<@!?(\d+)>$/);

  if (mention) {
    return (
      message.guild.members.cache.get(
        mention[1]
      ) || null
    );
  }

  if (/^\d{17,20}$/.test(input)) {
    return (
      message.guild.members.cache.get(
        input
      ) || null
    );
  }

  const search =
    input.toLowerCase();

  return (
    message.guild.members.cache.find(
      member =>
        member.user.username.toLowerCase() === search ||
        member.displayName.toLowerCase() === search ||
        member.user.tag.toLowerCase() === search
    ) || null
  );
}

function findRole(message, input) {
  if (!input) {
    return null;
  }

  const mention =
    input.match(/^<@&(\d+)>$/);

  if (mention) {
    return (
      message.guild.roles.cache.get(
        mention[1]
      ) || null
    );
  }

  if (/^\d{17,20}$/.test(input)) {
    return (
      message.guild.roles.cache.get(
        input
      ) || null
    );
  }

  const search =
    input.toLowerCase();

  return (
    message.guild.roles.cache.find(
      role =>
        role.name.toLowerCase() === search
    ) || null
  );
}

function canManageRole(message, role) {
  const botRole =
    message.guild.members.me.roles.highest;

  const moderatorRole =
    message.member.roles.highest;

  if (
    role.position >= botRole.position
  ) {
    return false;
  }

  if (
    role.position >= moderatorRole.position
  ) {
    return false;
  }

  return true;
}

async function safeDM(user, embed) {
  try {
    await user.send({
      embeds: [embed]
    });

    return true;
  } catch {
    return false;
  }
}

// ─────────────────────────────────────
// ADD ROLE
// ─────────────────────────────────────

async function addRole(message, member, role) {
  if (!moderatorCan(message)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to manage roles."
        )
      ]
    });

    return true;
  }

  if (!botCan(message)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to manage roles."
        )
      ]
    });

    return true;
  }

  if (!member || !role) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}addrole @user @role\``
        )
      ]
    });

    return true;
  }

  if (!canManageRole(message, role)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I can't manage that role."
        )
      ]
    });

    return true;
  }

  if (member.roles.cache.has(role.id)) {
    await message.reply({
      embeds: [
        actionEmbed(
          `<a:1h_v_exclamationmark:1536099391503335424> ${member} already has **${role.name}**.`
        )
      ]
    });

    return true;
  }

  try {
    await member.roles.add(
      role,
      `Added by ${message.author.tag}`
    );

    addHistory(
      message.guild,
      member.id,
      "Role added",
      `Added role ${role.name}`,
      message.author
    );

    await message.reply({
      embeds: [
        actionEmbed(
          `<a:000:1536075531114643606> successfully added **${role.name}** to ${member}.`
        )
      ]
    });

    await safeDM(
      member.user,
      actionEmbed(
        `<a:000:1536075531114643606> you were given the role **${role.name}**.\n\n` +
        `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
      )
    );

  } catch (error) {
    console.error(
      "Add role error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't add that role."
        )
      ]
    });
  }

  return true;
}

// ─────────────────────────────────────
// REMOVE ROLE
// ─────────────────────────────────────

async function removeRole(message, member, role) {
  if (!moderatorCan(message)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to manage roles."
        )
      ]
    });

    return true;
  }

  if (!botCan(message)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to manage roles."
        )
      ]
    });

    return true;
  }

  if (!member || !role) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}removerole @user @role\``
        )
      ]
    });

    return true;
  }

  if (!canManageRole(message, role)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I can't manage that role."
        )
      ]
    });

    return true;
  }

  if (!member.roles.cache.has(role.id)) {
    await message.reply({
      embeds: [
        actionEmbed(
          `<a:1h_v_exclamationmark:1536099391503335424> ${member} doesn't have **${role.name}**.`
        )
      ]
    });

    return true;
  }

  try {
    await member.roles.remove(
      role,
      `Removed by ${message.author.tag}`
    );

    addHistory(
      message.guild,
      member.id,
      "Role removed",
      `Removed role ${role.name}`,
      message.author
    );

    await message.reply({
      embeds: [
        actionEmbed(
          `<a:000:1536075531114643606> successfully removed **${role.name}** from ${member}.`
        )
      ]
    });

    await safeDM(
      member.user,
      actionEmbed(
        `<a:000:1536075531114643606> the role **${role.name}** was removed from you.\n\n` +
        `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
      )
    );

  } catch (error) {
    console.error(
      "Remove role error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't remove that role."
        )
      ]
    });
  }

  return true;
}

// ─────────────────────────────────────
// ROLE LIST
// ─────────────────────────────────────

async function roles(message) {
  const roleList =
    message.guild.roles.cache
      .filter(role => role.id !== message.guild.id)
      .sort(
        (a, b) =>
          b.position - a.position
      )
      .map(
        role =>
          `<@&${role.id}>`
      )
      .join(" ");

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:s4_ribbon:1536105740396400641> **server roles**\n\n` +
        `${roleList || "No roles found."}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// ROLE INFO
// ─────────────────────────────────────

async function roleInfo(message, role) {
  if (!role) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}roleinfo <role>\``
        )
      ]
    });

    return true;
  }

  const members =
    role.members.size;

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:s4_ribbon:1536105740396400641> **${role.name}**\n\n` +
        `<:1h_z_0:1536099399652999279> id : \`${role.id}\`\n` +
        `<:1h_z_1:1536099402895073443> members : **${members}**\n` +
        `<:1h_z_0:1536099399652999279> position : **${role.position}**\n` +
        `<:1h_z_1:1536099402895073443> color : \`${role.hexColor}\`\n` +
        `<:1h_z_0:1536099399652999279> mentionable : **${role.mentionable ? "yes" : "no"}**`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleRoles(message) {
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

  const member =
    findMember(
      message,
      args[0]
    );

  const role =
    findRole(
      message,
      args[1]
    );

  switch (command) {
    case "role":
    case "addrole":
    case "roleadd":
      return addRole(
        message,
        member,
        role
      );

    case "removerole":
    case "roleremove":
    case "delrole":
      return removeRole(
        message,
        member,
        role
      );

    case "roles":
      return roles(message);

    case "roleinfo":
      return roleInfo(
        message,
        findRole(
          message,
          args[0]
        )
      );

    default:
      return false;
  }
}

module.exports = {
  handleRoles
};
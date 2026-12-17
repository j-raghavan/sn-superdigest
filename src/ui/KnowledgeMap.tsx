import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Cluster, MapNode, engine} from '../native/engine';

const MAP_SIZE = 320;

// The cluster-first knowledge map: 5-15 theme clusters drawn at the static
// positions the engine precomputed (no physics, e-ink friendly). A bigger theme
// is a bigger circle; tapping one opens it.
export default function KnowledgeMap({
  onOpenCluster,
}: {
  onOpenCluster: (cluster: Cluster) => void;
}): React.JSX.Element {
  const [nodes, setNodes] = useState<MapNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    engine.map().then(found => {
      if (active) {
        setNodes(found);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>Building the map...</Text>
      </View>
    );
  }
  if (nodes.length === 0) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>No themes yet</Text>
      </View>
    );
  }
  return (
    <View style={styles.canvas} testID="superdigest-map">
      {nodes.map((node, i) => (
        <Node key={i} index={i} node={node} onOpenCluster={onOpenCluster} />
      ))}
    </View>
  );
}

function Node({
  index,
  node,
  onOpenCluster,
}: {
  index: number;
  node: MapNode;
  onOpenCluster: (cluster: Cluster) => void;
}): React.JSX.Element {
  const diameter = Math.max(2 * node.radius * MAP_SIZE, 44);
  return (
    <Pressable
      testID={`superdigest-cluster-${index}`}
      onPress={() => onOpenCluster(node.cluster)}
      style={[
        styles.node,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          left: node.x * MAP_SIZE - diameter / 2,
          top: node.y * MAP_SIZE - diameter / 2,
        },
      ]}>
      <Text style={styles.nodeLabel} numberOfLines={2}>
        {node.cluster.label || 'Theme'}
      </Text>
      <Text style={styles.nodeCount}>{node.cluster.members.length}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  canvas: {
    width: MAP_SIZE,
    height: MAP_SIZE,
    alignSelf: 'center',
    marginTop: 24,
    position: 'relative',
  },
  node: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#000000',
    backgroundColor: '#ffffff',
    padding: 4,
  },
  nodeLabel: {fontSize: 11, color: '#000000', textAlign: 'center'},
  nodeCount: {fontSize: 10, color: '#555555'},
  message: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32},
  messageText: {fontSize: 16, color: '#555555'},
});
